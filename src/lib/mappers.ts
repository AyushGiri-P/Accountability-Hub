import type {
  ActivityRecord as PrismaActivity,
  AuditLog as PrismaAuditLog,
  ConnectedAccount as PrismaConnectedAccount,
  Contribution as PrismaContribution,
  Institution as PrismaInstitution,
  Invitation as PrismaInvitation,
  Project as PrismaProject,
  ProjectActivity as PrismaProjectActivity,
  ProjectMember as PrismaProjectMember,
  Task as PrismaTask,
  TaskAssignment as PrismaTaskAssignment,
  TaskEvidence as PrismaTaskEvidence,
  User as PrismaUser,
  WorkEvidence as PrismaWorkEvidence,
} from "@prisma/client";

import type {
  ActivityRecord,
  ActivitySource,
  AuditLogEntry,
  ConnectedAccount,
  Contribution,
  EvidenceType,
  Institution,
  InstitutionRole,
  Invitation,
  InvitableRole,
  Member,
  Project,
  ProjectActivityEntry,
  ProjectMemberRole,
  ProjectStatus,
  ReviewStatus,
  Task,
  TaskPriority,
  TaskStatus,
  WorkEvidence,
} from "@/types/domain";
import type {
  EvidenceTypeValue,
  InstitutionRoleValue,
  ProjectActivityActionValue,
  ProjectActivityTargetValue,
  ProjectMemberRoleValue,
  ProjectStatusValue,
  ProviderValue,
  ReviewStatusValue,
  TaskPriorityValue,
  TaskStatusValue,
} from "@/types/enums";

/**
 * Translation between the strings stored in SQLite and the labels the UI
 * renders. SQLite has no enum type, so reads are typed as `string`; the lookups
 * below coerce them back to the domain unions (falling back to a safe default
 * if the database somehow contains an unknown value).
 */

// Values where the stored string already equals the label.
const INSTITUTION_ROLES: readonly InstitutionRoleValue[] = [
  "OWNER",
  "ADMIN",
  "FACULTY",
  "STUDENT",
];
const PROJECT_MEMBER_ROLES: readonly ProjectMemberRoleValue[] = [
  "PROJECT_LEAD",
  "FACULTY",
  "MEMBER",
];
const PROJECT_STATUSES: readonly ProjectStatusValue[] = [
  "Active",
  "Completed",
  "Archived",
];
const TASK_PRIORITIES: readonly TaskPriorityValue[] = ["Low", "Medium", "High"];
const EVIDENCE_TYPES: readonly EvidenceTypeValue[] = [
  "Link",
  "File",
  "Commit",
  "Document",
];

function match<T extends string>(values: readonly T[], value: string, fallback: T): T {
  return (values as readonly string[]).includes(value) ? (value as T) : fallback;
}

export function toInstitutionRole(role: string): InstitutionRole {
  return match(INSTITUTION_ROLES, role, "STUDENT");
}

/** @deprecated Prefer {@link toInstitutionRole}. */
export function toMemberRole(role: string): InstitutionRole {
  return toInstitutionRole(role);
}

export function toProjectMemberRole(role: string): ProjectMemberRole {
  return match(PROJECT_MEMBER_ROLES, role, "MEMBER");
}

export function toProjectStatus(status: string): ProjectStatus {
  return match(PROJECT_STATUSES, status, "Active");
}

export function toTaskPriority(priority: string): TaskPriority {
  return match(TASK_PRIORITIES, priority, "Medium");
}

export function toEvidenceType(type: string): EvidenceType {
  return match(EVIDENCE_TYPES, type, "Link");
}

const TASK_STATUS_LABELS: Record<TaskStatusValue, TaskStatus> = {
  Todo: "To Do",
  InProgress: "In Progress",
  Completed: "Completed",
};

const TASK_STATUS_VALUES: Record<TaskStatus, TaskStatusValue> = {
  "To Do": "Todo",
  "In Progress": "InProgress",
  Completed: "Completed",
};

const REVIEW_STATUS_LABELS: Record<ReviewStatusValue, ReviewStatus> = {
  Pending: "Pending",
  Approved: "Approved",
  NeedsChanges: "Needs Changes",
};

const REVIEW_STATUS_VALUES: Record<ReviewStatus, ReviewStatusValue> = {
  Pending: "Pending",
  Approved: "Approved",
  "Needs Changes": "NeedsChanges",
};

export function toTaskStatus(status: string): TaskStatus {
  return TASK_STATUS_LABELS[status as TaskStatusValue] ?? "To Do";
}

export function toPrismaTaskStatus(status: TaskStatus): TaskStatusValue {
  return TASK_STATUS_VALUES[status];
}

export function toReviewStatus(status: string): ReviewStatus {
  return REVIEW_STATUS_LABELS[status as ReviewStatusValue] ?? "Pending";
}

export function toPrismaReviewStatus(status: ReviewStatus): ReviewStatusValue {
  return REVIEW_STATUS_VALUES[status];
}

const PROVIDER_LABELS: Record<ProviderValue, ActivitySource> = {
  GitHub: "GitHub",
  GoogleDrive: "Google Drive",
  Figma: "Figma",
  Manual: "Manual",
};

const PROVIDER_VALUES: Record<ActivitySource, ProviderValue> = {
  GitHub: "GitHub",
  "Google Drive": "GoogleDrive",
  Figma: "Figma",
  Manual: "Manual",
};

export function toProvider(provider: string): ActivitySource {
  return PROVIDER_LABELS[provider as ProviderValue] ?? "Manual";
}

export function toPrismaProvider(provider: ActivitySource): ProviderValue {
  return PROVIDER_VALUES[provider];
}

export function toInstitution(record: PrismaInstitution): Institution {
  return {
    id: record.id,
    name: record.name,
    slug: record.slug,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function toMember(record: PrismaUser): Member {
  return {
    id: record.id,
    name: record.name,
    email: record.email,
    role: toMemberRole(record.role),
    institutionId: record.institutionId,
    isActive: record.isActive,
    createdAt: record.createdAt.toISOString(),
  };
}

export type ProjectWithMembers = PrismaProject & {
  members: PrismaProjectMember[];
};

export function toProject(record: ProjectWithMembers): Project {
  return {
    id: record.id,
    name: record.name,
    description: record.description,
    leaderId: record.leaderId,
    createdById: record.createdById,
    memberIds: record.members.map((member) => member.userId),
    deadline: record.deadline.toISOString(),
    status: toProjectStatus(record.status),
    createdAt: record.createdAt.toISOString(),
  };
}

export type TaskWithRelations = PrismaTask & {
  assignments: PrismaTaskAssignment[];
  evidence: PrismaTaskEvidence[];
};

export function toTask(record: TaskWithRelations): Task {
  return {
    id: record.id,
    projectId: record.projectId,
    title: record.title,
    description: record.description,
    assignedTo: record.assignments[0]?.userId ?? null,
    priority: toTaskPriority(record.priority),
    status: toTaskStatus(record.status),
    effortPoints: record.effortPoints,
    dueDate: record.dueDate ? record.dueDate.toISOString() : null,
    createdAt: record.createdAt.toISOString(),
    completedAt: record.completedAt ? record.completedAt.toISOString() : null,
  };
}

export type ContributionWithEvidence = PrismaContribution & {
  evidence: PrismaWorkEvidence[];
};

export function toWorkEvidence(record: PrismaWorkEvidence): WorkEvidence {
  return {
    id: record.id,
    contributionId: record.contributionId,
    type: toEvidenceType(record.type),
    url: record.url,
    description: record.description,
    createdAt: record.createdAt.toISOString(),
  };
}

export function toContribution(record: ContributionWithEvidence): Contribution {
  return {
    id: record.id,
    taskId: record.taskId,
    projectId: record.projectId,
    memberId: record.memberId,
    description: record.description,
    reviewStatus: toReviewStatus(record.reviewStatus),
    submittedAt: record.submittedAt.toISOString(),
    reviewedBy: record.reviewedById,
    reviewedAt: record.reviewedAt ? record.reviewedAt.toISOString() : null,
    evidence: record.evidence.map(toWorkEvidence),
  };
}

export function toConnectedAccount(record: PrismaConnectedAccount): ConnectedAccount {
  return {
    id: record.id,
    userId: record.userId,
    provider: toProvider(record.provider) as ConnectedAccount["provider"],
    providerAccountId: record.providerAccountId,
    displayName: record.displayName,
    scope: record.scope,
    connected: Boolean(record.accessTokenEncrypted),
    expiresAt: record.expiresAt ? record.expiresAt.toISOString() : null,
    createdAt: record.createdAt.toISOString(),
  };
}

export function toActivityRecord(record: PrismaActivity): ActivityRecord {
  return {
    id: record.id,
    provider: toProvider(record.provider),
    externalId: record.externalId,
    type: record.type,
    title: record.title,
    url: record.url,
    authorLogin: record.authorLogin,
    occurredAt: record.occurredAt.toISOString(),
    createdAt: record.createdAt.toISOString(),
  };
}

export function toInvitation(record: PrismaInvitation): Invitation {
  return {
    id: record.id,
    email: record.email,
    institutionId: record.institutionId,
    role: match<InvitableRole>(["FACULTY", "STUDENT"], record.role, "STUDENT"),
    expiresAt: record.expiresAt.toISOString(),
    usedAt: record.usedAt ? record.usedAt.toISOString() : null,
    createdById: record.createdById,
    createdAt: record.createdAt.toISOString(),
  };
}

export type ProjectActivityWithNames = PrismaProjectActivity & {
  actor?: { name: string } | null;
  project?: { name: string } | null;
};

/**
 * Prefers the live actor/project name so renames show up, and falls back to the
 * snapshot stored on the row once the user or project no longer exists.
 */
export function toProjectActivityEntry(
  record: ProjectActivityWithNames
): ProjectActivityEntry {
  return {
    id: record.id,
    actorId: record.actorId,
    actorName: record.actor?.name ?? record.actorName,
    action: record.action as ProjectActivityActionValue,
    targetType: record.targetType as ProjectActivityTargetValue,
    targetId: record.targetId,
    targetTitle: record.targetTitle,
    projectId: record.projectId,
    projectName: record.project?.name ?? record.projectName,
    detail: record.detail,
    createdAt: record.createdAt.toISOString(),
  };
}

export function toAuditLogEntry(record: PrismaAuditLog): AuditLogEntry {
  return {
    id: record.id,
    actorId: record.actorId,
    institutionId: record.institutionId,
    action: record.action,
    resourceType: record.resourceType,
    resourceId: record.resourceId,
    metadata:
      record.metadata && typeof record.metadata === "object"
        ? (record.metadata as Record<string, unknown>)
        : null,
    createdAt: record.createdAt.toISOString(),
  };
}
