import "server-only";

import { ZodError, type ZodType } from "zod";

import { AppError, flattenZodError } from "./errors";
import type { ActionState } from "@/types/actions";

export type { ActionState } from "@/types/actions";
export { idleActionState } from "@/types/actions";

/** Convert a thrown error into a client-safe {@link ActionState}. */
export function actionStateFromError(error: unknown): ActionState {
  if (error instanceof AppError) {
    return { status: "error", message: error.message, fields: error.fields };
  }

  if (error instanceof ZodError) {
    return {
      status: "error",
      message: "Please fix the highlighted fields and try again.",
      fields: flattenZodError(error),
    };
  }

  console.error("[action] unhandled error:", error);
  return {
    status: "error",
    message: "Invalid credentials or an unexpected error occurred. Please try again.",
  };
}

/**
 * Convert a `FormData` instance to a plain object.
 *
 * - Repeated keys become arrays (e.g. multi-select `memberIds`).
 * - Empty string values are dropped so optional fields stay optional.
 */
export function formDataToObject(formData: FormData): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  for (const [key, value] of formData.entries()) {
    if (typeof value !== "string" || value === "") continue;

    if (key in result) {
      const existing = result[key];
      result[key] = Array.isArray(existing)
        ? [...existing, value]
        : [existing, value];
    } else {
      result[key] = value;
    }
  }

  return result;
}

/** Validate a `FormData` payload against a Zod schema. Throws on failure. */
export function parseFormData<T>(schema: ZodType<T>, formData: FormData): T {
  return schema.parse(formDataToObject(formData));
}
