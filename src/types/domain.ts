/**
 * Domain types shared between the server (modules / API) and the client (components).
 *
 * These types use the human-readable labels that the UI already renders. The
 * persistence layer (Prisma enums) is mapped to these shapes inside the module
 * services, so components never depend on database enums directly.
 */

import type {
  ProjectActivityActionValue,
  ProjectActivityTargetValue,
} from "./enums";

export type Institution = {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
  updatedAt: string;
};

/**
 * Institution-level role. See `INSTITUTION_ROLES` in `src/types/enums.ts`.
 */
export type InstitutionRole = "OWNER" | "ADMIN" | "FACULTY" | "STUDENT";

/** Backwards-compatible alias for {@link InstitutionRole}. */
export type MemberRole = InstitutionRole;

export type Member = {
  id: string;
  name: string;
  email: string;
  role: InstitutionRole;
  institutionId: string | null;
  isActive: boolean;
  createdAt: string;
};

export type ProjectStatus = "Active" | "Completed" | "Archived";

export type Project = {
  id: string;
  name: string;
  description: string;
  leaderId: string | null;
  createdById: string | null;
  memberIds: string[];
  deadline: string;
  status: ProjectStatus;
  createdAt: string;
};

/**
 * Project-level role. Deliberately separate from {@link InstitutionRole}:
 * a project leader is not an institution administrator.
 */
export type ProjectMemberRole = "PROJECT_LEAD" | "FACULTY" | "MEMBER";

export type ProjectMember = {
  projectId: string;
  memberId: string;
  role: ProjectMemberRole;
  joinedAt: string;
};

export type TaskPriority = "Low" | "Medium" | "High";

export type TaskStatus = "To Do" | "In Progress" | "Completed";

export type Task = {
  id: string;
  projectId: string;
  title: string;
  description: string;
  assignedTo: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  effortPoints: number;
  dueDate: string | null;
  createdAt: string;
  completedAt: string | null;
};

export type ReviewStatus = "Pending" | "Approved" | "Needs Changes";

export type EvidenceType = "Link" | "File" | "Commit" | "Document";

export type WorkEvidence = {
  id: string;
  contributionId: string;
  type: EvidenceType;
  url: string | null;
  description: string | null;
  createdAt: string;
};

export type Contribution = {
  id: string;
  taskId: string;
  projectId: string;
  memberId: string;
  description: string;
  reviewStatus: ReviewStatus;
  submittedAt: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  evidence: WorkEvidence[];
};

export type IntegrationProvider = "GitHub" | "Google Drive" | "Figma";

export type ConnectedAccount = {
  id: string;
  userId: string;
  provider: IntegrationProvider;
  providerAccountId: string;
  displayName: string | null;
  scope: string | null;
  connected: boolean;
  expiresAt: string | null;
  createdAt: string;
};

export type ActivitySource = IntegrationProvider | "Manual";

export type ActivityRecord = {
  id: string;
  provider: ActivitySource;
  externalId: string;
  type: string;
  title: string;
  url: string | null;
  authorLogin: string | null;
  occurredAt: string;
  createdAt: string;
};

/** Roles that can be granted through an invitation. */
export type InvitableRole = "FACULTY" | "STUDENT";

export type Invitation = {
  id: string;
  email: string;
  institutionId: string;
  role: InvitableRole;
  expiresAt: string;
  usedAt: string | null;
  createdById: string | null;
  createdAt: string;
};

/**
 * Result of creating an invitation. The raw `token` is only ever returned here;
 * the database stores just its hash.
 */
export type CreatedInvitation = {
  invitation: Invitation;
  token: string;
};

/** One line of the user-facing activity feed. See `ProjectActivity` in the schema. */
export type ProjectActivityEntry = {
  id: string;
  actorId: string | null;
  actorName: string;
  action: ProjectActivityActionValue;
  targetType: ProjectActivityTargetValue;
  targetId: string | null;
  targetTitle: string | null;
  projectId: string | null;
  projectName: string | null;
  detail: string | null;
  createdAt: string;
};

export type AuditLogEntry = {
  id: string;
  actorId: string | null;
  institutionId: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
};
