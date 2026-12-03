import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";

import { env } from "@/lib/utils/env";
import { signToken, verifyToken } from "@/lib/utils/crypto";
import { UnauthorizedError } from "@/lib/utils/errors";
import { getMemberById } from "@/modules/auth/auth.repository";
import type { Member } from "@/types/domain";

import { SESSION_COOKIE } from "./cookie";

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

type SessionPayload = {
  userId: string;
  issuedAt: number;
};

/** Persist a signed session cookie for the given user. */
export async function createSession(userId: string): Promise<void> {
  const token = signToken(
    { userId, issuedAt: Date.now() } satisfies SessionPayload,
    env.AUTH_SECRET
  );

  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

/** Remove the session cookie. */
export async function destroySession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

/** Decode the session cookie without touching the database. */
export async function getSessionUserId(): Promise<string | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const payload = verifyToken<SessionPayload>(token, env.AUTH_SECRET);
  return payload?.userId ?? null;
}

/**
 * Resolve the signed-in member, or null when there is no valid session.
 *
 * Cached per request with React's `cache` so the layout and the page behind it
 * share a single cookie read and user query.
 */
export const getCurrentUser = cache(async (): Promise<Member | null> => {
  const userId = await getSessionUserId();
  if (!userId) return null;
  return getMemberById(userId);
});

/** Resolve the signed-in member or redirect to the login screen. */
export async function requireUser(): Promise<Member> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

/** Resolve the signed-in member or throw for API/route-handler callers. */
export async function requireApiUser(): Promise<Member> {
  // Route handlers that read the session must never be prerendered at build
  // time; `connection()` hands them over to request-time rendering.
  await connection();
  const user = await getCurrentUser();
  if (!user) {
    throw new UnauthorizedError();
  }
  return user;
}

export { SESSION_COOKIE } from "./cookie";
