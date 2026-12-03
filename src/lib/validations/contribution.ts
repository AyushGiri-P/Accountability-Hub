import { z } from "zod";
import { evidenceTypeSchema, reviewStatusSchema, uuidSchema } from "./common";

export const evidenceSchema = z.object({
  type: evidenceTypeSchema.default("Link"),
  url: z.string().trim().url("Evidence links must be valid URLs.").optional(),
  description: z.string().trim().max(500).optional(),
});

export const createContributionSchema = z.object({
  taskId: uuidSchema,
  // Optional and ignored: the author is always the signed-in user.
  memberId: uuidSchema.optional(),
  description: z.string().trim().min(3, "Describe the contribution.").max(1000),
  evidence: z.array(evidenceSchema).max(10).default([]),
});

export const reviewContributionSchema = z.object({
  reviewStatus: reviewStatusSchema,
  reviewedBy: uuidSchema.nullable().optional(),
});

export const listContributionsQuerySchema = z.object({
  projectId: uuidSchema.optional(),
  memberId: uuidSchema.optional(),
  reviewStatus: reviewStatusSchema.optional(),
});

export type CreateContributionInput = z.infer<typeof createContributionSchema>;
export type ReviewContributionInput = z.infer<typeof reviewContributionSchema>;
export type EvidenceInput = z.infer<typeof evidenceSchema>;
