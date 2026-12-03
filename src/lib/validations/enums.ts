import { z } from "zod";

import {
  EVIDENCE_TYPES,
  MEMBER_ROLES,
  PROJECT_MEMBER_ROLES,
  PROJECT_STATUSES,
  PROVIDERS,
  REVIEW_STATUSES,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from "@/types/enums";

/**
 * Zod schemas for the values that are persisted to SQLite.
 *
 * They mirror the constants in `src/types/enums.ts` and exist so that stored
 * strings can be validated wherever they cross a boundary (writes, imports,
 * integration payloads). UI-facing request schemas live in `./common`.
 */
export const memberRoleValueSchema = z.enum(MEMBER_ROLES);
export const projectStatusValueSchema = z.enum(PROJECT_STATUSES);
export const projectMemberRoleValueSchema = z.enum(PROJECT_MEMBER_ROLES);
export const taskPriorityValueSchema = z.enum(TASK_PRIORITIES);
export const taskStatusValueSchema = z.enum(TASK_STATUSES);
export const reviewStatusValueSchema = z.enum(REVIEW_STATUSES);
export const evidenceTypeValueSchema = z.enum(EVIDENCE_TYPES);
export const providerValueSchema = z.enum(PROVIDERS);
