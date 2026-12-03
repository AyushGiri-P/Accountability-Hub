/**
 * Domain types shared between the server (modules / API) and the client (components).
 *
 * These types use the human-readable labels that the UI already renders. The
 * persistence layer (Prisma enums) is mapped to these shapes inside the module
 * services, so components never depend on database enums directly.
 */

export type Institution = {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
  updatedAt: string;
};

export type MemberRole = "Owner" | "Admin" | "Member";

export type Member = {
  id: string;
  name: string;
  email: string;
  role: MemberRole;
  institutionId: string | null;
  createdAt: string;
};

export type ProjectStatus = "Active" | "Completed" | "Archived";

export type Project = {
  id: string;
  name: string;
  description: string;
  leaderId: string | null;
  memberIds: string[];
  deadline: string;
  status: ProjectStatus;
  createdAt: string;
};

export type ProjectMemberRole = "Leader" | "Member";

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
