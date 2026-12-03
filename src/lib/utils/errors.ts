import { ZodError } from "zod";

import type { ApiErrorCode } from "@/types/api";

/** Convert a Zod error into a `field -> messages` map for form/JSON output. */
export function flattenZodError(error: ZodError): Record<string, string[]> {
  const fields: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    fields[key] = [...(fields[key] ?? []), issue.message];
  }
  return fields;
}

/**
 * Application-level error with an HTTP status and a stable API error code.
 * Route handlers translate these into JSON responses.
 */
export class AppError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly fields?: Record<string, string[]>;

  constructor(
    code: ApiErrorCode,
    message: string,
    status: number,
    fields?: Record<string, string[]>
  ) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
    this.fields = fields;
  }
}

export class ValidationError extends AppError {
  constructor(message = "The submitted data is invalid.", fields?: Record<string, string[]>) {
    super("BAD_REQUEST", message, 400, fields);
    this.name = "ValidationError";
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "You must be signed in to perform this action.") {
    super("UNAUTHORIZED", message, 401);
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You do not have permission to perform this action.") {
    super("FORBIDDEN", message, 403);
    this.name = "ForbiddenError";
  }
}

export class NotFoundError extends AppError {
  constructor(message = "The requested record was not found.") {
    super("NOT_FOUND", message, 404);
    this.name = "NotFoundError";
  }
}

export class ConflictError extends AppError {
  constructor(message = "A record with these details already exists.") {
    super("CONFLICT", message, 409);
    this.name = "ConflictError";
  }
}

/** Thrown by integrations that require credentials which are not configured. */
export class IntegrationNotConfiguredError extends AppError {
  constructor(provider: string) {
    super(
      "BAD_REQUEST",
      `The ${provider} integration is not configured. Add its credentials to .env.local to enable syncing.`,
      400
    );
    this.name = "IntegrationNotConfiguredError";
  }
}
