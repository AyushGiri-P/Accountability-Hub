/**
 * Canonical enum values stored in the SQLite database.
 *
 * SQLite has no native enum type, so every enum-backed column is a plain
 * `String` in `database/schema.prisma`. These constants are the single source
 * of truth for what those strings may contain, and the matching Zod schemas in
 * `src/lib/validations/enums.ts` enforce them at the application boundary.
 *
 * Some stored values differ from the labels the UI renders (for example
 * `"InProgress"` vs `"In Progress"`). The translation lives in
 * `src/lib/mappers.ts`; see `src/types/domain.ts` for the UI-facing unions.
 */

export const MEMBER_ROLES = ["Owner", "Admin", "Member"] as const;
export type MemberRoleValue = (typeof MEMBER_ROLES)[number];

export const PROJECT_STATUSES = ["Active", "Completed", "Archived"] as const;
export type ProjectStatusValue = (typeof PROJECT_STATUSES)[number];

export const PROJECT_MEMBER_ROLES = ["Leader", "Member"] as const;
export type ProjectMemberRoleValue = (typeof PROJECT_MEMBER_ROLES)[number];

export const TASK_PRIORITIES = ["Low", "Medium", "High"] as const;
export type TaskPriorityValue = (typeof TASK_PRIORITIES)[number];

export const TASK_STATUSES = ["Todo", "InProgress", "Completed"] as const;
export type TaskStatusValue = (typeof TASK_STATUSES)[number];

export const REVIEW_STATUSES = ["Pending", "Approved", "NeedsChanges"] as const;
export type ReviewStatusValue = (typeof REVIEW_STATUSES)[number];

export const EVIDENCE_TYPES = ["Link", "File", "Commit", "Document"] as const;
export type EvidenceTypeValue = (typeof EVIDENCE_TYPES)[number];

export const PROVIDERS = ["GitHub", "GoogleDrive", "Figma", "Manual"] as const;
export type ProviderValue = (typeof PROVIDERS)[number];
