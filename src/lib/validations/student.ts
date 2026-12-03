import { z } from "zod";
import { institutionRoleSchema, uuidSchema } from "./common";

const activeFlagSchema = z
  .union([z.boolean(), z.enum(["true", "false"])])
  .transform((value) => value === true || value === "true")
  .optional();

export const createStudentSchema = z.object({
  name: z.string().trim().min(2, "Name is required.").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  // Only OWNER/ADMIN can create users. The service narrows which roles are
  // assignable (ADMIN may create FACULTY/STUDENT; only OWNER may create ADMIN).
  role: institutionRoleSchema.default("STUDENT"),
  // Accepted for backwards compatibility but ignored: the institution is always
  // derived from the authenticated actor.
  institutionId: uuidSchema.nullable().optional(),
  isActive: activeFlagSchema,
});

export const updateStudentSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().toLowerCase().email().optional(),
  role: institutionRoleSchema.optional(),
  institutionId: uuidSchema.nullable().optional(),
  isActive: activeFlagSchema,
});

export type CreateStudentInput = z.infer<typeof createStudentSchema>;
export type UpdateStudentInput = z.infer<typeof updateStudentSchema>;
