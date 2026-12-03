import { NextResponse, type NextRequest } from "next/server";

import { SESSION_COOKIE } from "@/lib/auth/cookie";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/projects",
  "/tasks",
  "/contributions",
  "/students",
  "/analytics",
  "/history",
];

const AUTH_PATHS = new Set(["/login", "/register"]);

/**
 * Fast, cookie-presence based routing.
 *
 * This is only a UX guard: it redirects obvious anonymous/authenticated
 * mismatches before rendering. Real authorization is still enforced inside the
 * dashboard layout, server actions and route handlers by verifying the signed
 * session.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);

  if (pathname === "/") {
    return NextResponse.redirect(
      new URL(hasSession ? "/dashboard" : "/login", request.url)
    );
  }

  if (AUTH_PATHS.has(pathname) && hasSession) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (isProtected && !hasSession) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/login",
    "/register",
    "/dashboard/:path*",
    "/projects/:path*",
    "/tasks/:path*",
    "/contributions/:path*",
    "/students/:path*",
    "/analytics/:path*",
    "/history/:path*",
  ],
};