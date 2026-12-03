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

/**
 * Institution-level roles (stored on `User.role`).
 *
 * - OWNER: full control of the institution.
 * - ADMIN: manages users, projects and tasks except ownership.
 * - FACULTY: creates and manages the projects they own or are assigned to.
 * - STUDENT: submits work and updates their own assigned tasks.
 */
export const INSTITUTION_ROLES = ["OWNER", "ADMIN", "FACULTY", "STUDENT"] as const;
export type InstitutionRoleValue = (typeof INSTITUTION_ROLES)[number];

/**
 * Backwards-compatible alias. The `User.role` column used to be called
 * "member role"; it now stores an {@link InstitutionRoleValue}.
 */
export const MEMBER_ROLES = INSTITUTION_ROLES;
export type MemberRoleValue = InstitutionRoleValue;

/**
 * Project-level membership roles (stored on `ProjectMember.role`).
 *
 * These are intentionally a separate dimension from institution roles:
 * a STUDENT may be a PROJECT_LEAD, and a FACULTY member is a project
 * supervisor rather than an institution administrator.
 */
export const PROJECT_MEMBER_ROLES = [
  "PROJECT_LEAD",
  "FACULTY",
  "MEMBER",
] as const;
export type ProjectMemberRoleValue = (typeof PROJECT_MEMBER_ROLES)[number];

export const PROJECT_STATUSES = ["Active", "Completed", "Archived"] as const;
export type ProjectStatusValue = (typeof PROJECT_STATUSES)[number];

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

/**
 * Events shown in the activity feed (stored on `ProjectActivity.action`).
 * The wording for each event lives in `src/lib/activity-feed.ts`.
 */
export const PROJECT_ACTIVITY_ACTIONS = [
  "project.create",
  "project.update",
  "project.delete",
  "project.member_add",
  "project.member_remove",
  "task.create",
  "task.update",
  "task.assign",
  "task.status_update",
  "task.delete",
  "contribution.create",
  "contribution.review",
  "contribution.evidence_add",
  "contribution.delete",
] as const;
export type ProjectActivityActionValue = (typeof PROJECT_ACTIVITY_ACTIONS)[number];

export const PROJECT_ACTIVITY_TARGETS = [
  "Project",
  "ProjectMember",
  "Task",
  "Contribution",
] as const;
export type ProjectActivityTargetValue = (typeof PROJECT_ACTIVITY_TARGETS)[number];
