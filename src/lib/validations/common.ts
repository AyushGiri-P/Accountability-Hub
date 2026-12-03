import { z } from "zod";

import {
  EVIDENCE_TYPES,
  INSTITUTION_ROLES,
  PROJECT_MEMBER_ROLES,
  PROJECT_STATUSES,
  TASK_PRIORITIES,
} from "@/types/enums";

export const uuidSchema = z.string().uuid("A valid identifier is required.");

/** Accepts date-only (yyyy-mm-dd) or full ISO strings. */
export const dateStringSchema = z
  .string()
  .min(1, "A date is required.")
  .refine((value) => !Number.isNaN(new Date(value).getTime()), {
    message: "Enter a valid date.",
  });

export const optionalDateSchema = z
  .union([dateStringSchema, z.literal(""), z.null()])
  .optional()
  .transform((value) => (value ? value : null))
  .optional();

export const idParamSchema = z.object({ id: uuidSchema });

// Values that the UI and the database agree on can reuse the stored constants.
export const taskPrioritySchema = z.enum(TASK_PRIORITIES);
export const projectStatusSchema = z.enum(PROJECT_STATUSES);
export const institutionRoleSchema = z.enum(INSTITUTION_ROLES);
/** @deprecated Prefer {@link institutionRoleSchema}. Kept for existing imports. */
export const memberRoleSchema = institutionRoleSchema;
export const projectMemberRoleSchema = z.enum(PROJECT_MEMBER_ROLES);
export const evidenceTypeSchema = z.enum(EVIDENCE_TYPES);

// Values whose UI labels differ from the stored strings are validated in their
// UI form here; services translate them with `src/lib/mappers.ts`.
export const taskStatusSchema = z.enum(["To Do", "In Progress", "Completed"]);
export const reviewStatusSchema = z.enum(["Pending", "Approved", "Needs Changes"]);
export const providerSchema = z.enum(["GitHub", "Google Drive", "Figma"]);
