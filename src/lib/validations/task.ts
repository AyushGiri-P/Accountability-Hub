import { z } from "zod";
import {
  optionalDateSchema,
  taskPrioritySchema,
  taskStatusSchema,
  uuidSchema,
} from "./common";

export const createTaskSchema = z.object({
  projectId: uuidSchema,
  title: z.string().trim().min(2, "Task title is required.").max(160),
  description: z.string().trim().max(1000).default(""),
  assignedTo: uuidSchema.nullable().optional(),
  priority: taskPrioritySchema.default("Medium"),
  status: taskStatusSchema.default("To Do"),
  effortPoints: z.coerce.number().int().min(0).max(200).default(0),
  dueDate: optionalDateSchema,
});

export const updateTaskSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(1000).optional(),
  assignedTo: uuidSchema.nullable().optional(),
  priority: taskPrioritySchema.optional(),
  status: taskStatusSchema.optional(),
  effortPoints: z.coerce.number().int().min(0).max(200).optional(),
  dueDate: optionalDateSchema,
});

export const listTasksQuerySchema = z.object({
  projectId: uuidSchema.optional(),
  assignedTo: uuidSchema.optional(),
  status: taskStatusSchema.optional(),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
