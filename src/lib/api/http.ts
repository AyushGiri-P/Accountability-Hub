import "server-only";

import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { ZodError, type output, type ZodTypeAny } from "zod";

import {
  AppError,
  ConflictError,
  flattenZodError,
  NotFoundError,
  ValidationError,
} from "@/lib/utils/errors";
import type { ApiErrorBody } from "@/types/api";

export function jsonOk<T>(data: T, status = 200): NextResponse {
  return NextResponse.json({ data }, { status });
}

export function jsonError(error: unknown): NextResponse {
  // Let Next.js handle its own control-flow errors (redirects, request-time
  // APIs invoked during prerender validation) instead of mapping them to 500.
  unstable_rethrow(error);

  const body = toErrorBody(error);

  if (!(error instanceof AppError) && !(error instanceof ZodError)) {
    // Unexpected failures are logged server-side so they are visible in the
    // terminal without leaking details to the client.
    console.error("[api] unhandled error:", error);
  }

  return NextResponse.json(body, { status: statusFor(error) });
}

function statusFor(error: unknown): number {
  if (error instanceof AppError) return error.status;
  if (error instanceof ZodError) return 400;
  return 500;
}

function toErrorBody(error: unknown): ApiErrorBody {
  if (error instanceof ValidationError) {
    return { error: { code: error.code, message: error.message, fields: error.fields } };
  }

  if (error instanceof AppError) {
    return { error: { code: error.code, message: error.message } };
  }

  if (error instanceof ZodError) {
    return {
      error: {
        code: "BAD_REQUEST",
        message: "The submitted data is invalid.",
        fields: flattenZodError(error),
      },
    };
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return { error: prismaError(error) };
  }

  return {
    error: {
      code: "INTERNAL",
      message: "Something went wrong while processing the request.",
    },
  };
}

function prismaError(
  error: Prisma.PrismaClientKnownRequestError
): ApiErrorBody["error"] {
  switch (error.code) {
    case "P2002":
      return {
        code: "CONFLICT",
        message: "A record with these details already exists.",
      };
    case "P2025":
      return { code: "NOT_FOUND", message: "The requested record was not found." };
    case "P2003":
      return {
        code: "CONFLICT",
        message: "This record is still referenced by other data and cannot be removed.",
      };
    default:
      return { code: "INTERNAL", message: "A database error occurred." };
  }
}

/** Validate a JSON request body against a Zod schema. */
export async function parseJson<S extends ZodTypeAny>(
  request: Request,
  schema: S
): Promise<output<S>> {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    throw new ValidationError("Request body must be valid JSON.");
  }

  const result = schema.safeParse(payload);
  if (!result.success) {
    throw new ValidationError("The submitted data is invalid.", flattenZodError(result.error));
  }

  return result.data;
}

/** Validate query parameters against a Zod schema. */
export function parseQuery<S extends ZodTypeAny>(
  request: Request,
  schema: S
): output<S> {
  const params = Object.fromEntries(new URL(request.url).searchParams.entries());
  const result = schema.safeParse(params);
  if (!result.success) {
    throw new ValidationError("The query parameters are invalid.", flattenZodError(result.error));
  }
  return result.data;
}

export { ConflictError, flattenZodError, NotFoundError, ValidationError };
