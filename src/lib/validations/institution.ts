import { z } from "zod";

export const createInstitutionSchema = z.object({
  name: z.string().trim().min(2, "Institution name is required.").max(120),
});

export const updateInstitutionSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
});

export type CreateInstitutionInput = z.infer<typeof createInstitutionSchema>;
export type UpdateInstitutionInput = z.infer<typeof updateInstitutionSchema>;
