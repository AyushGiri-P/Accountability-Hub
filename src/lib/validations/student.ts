import { z } from "zod";
import { memberRoleSchema, uuidSchema } from "./common";

export const createStudentSchema = z.object({
  name: z.string().trim().min(2, "Name is required.").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  role: memberRoleSchema.default("Member"),
  institutionId: uuidSchema.nullable().optional(),
});

export const updateStudentSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().toLowerCase().email().optional(),
  role: memberRoleSchema.optional(),
  institutionId: uuidSchema.nullable().optional(),
});

export type CreateStudentInput = z.infer<typeof createStudentSchema>;
export type UpdateStudentInput = z.infer<typeof updateStudentSchema>;
