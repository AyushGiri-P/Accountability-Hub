import { z } from "zod";
import { dateStringSchema, projectStatusSchema, uuidSchema } from "./common";

export const createProjectSchema = z.object({
  name: z.string().trim().min(2, "Project name is required.").max(120),
  description: z.string().trim().max(1000).default(""),
  deadline: dateStringSchema,
  leaderId: uuidSchema.nullable().optional(),
  memberIds: z.array(uuidSchema).default([]),
  institutionId: uuidSchema.nullable().optional(),
});

export const updateProjectSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(1000).optional(),
  deadline: dateStringSchema.optional(),
  leaderId: uuidSchema.nullable().optional(),
  status: projectStatusSchema.optional(),
});

export const projectMemberSchema = z.object({
  memberId: uuidSchema,
  role: z.enum(["Leader", "Member"]).default("Member"),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type ProjectMemberInput = z.infer<typeof projectMemberSchema>;
