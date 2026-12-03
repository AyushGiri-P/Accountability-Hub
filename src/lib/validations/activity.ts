import { z } from "zod";
import { dateStringSchema, providerSchema } from "./common";

export const createActivitySchema = z.object({
  provider: providerSchema,
  externalId: z.string().trim().max(200).optional(),
  type: z.string().trim().min(2).max(80),
  title: z.string().trim().min(2).max(300),
  url: z.string().trim().url().optional(),
  authorLogin: z.string().trim().max(120).optional(),
  occurredAt: dateStringSchema,
});

export type CreateActivityInput = z.infer<typeof createActivitySchema>;
