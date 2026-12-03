import "server-only";

import {
  getAccessibleProjectIds,
  requirePermission,
  requireProjectAccess,
} from "@/lib/auth/authorization";
import { isInstitutionManager } from "@/lib/auth/permissions";
import {
  toContribution,
  toPrismaReviewStatus,
  toWorkEvidence,
} from "@/lib/mappers";
import { prisma } from "@/lib/prisma";
import {
  ForbiddenError,
  NotFoundError,
} from "@/lib/utils/errors";
import type {
  CreateContributionInput,
  EvidenceInput,
  ReviewContributionInput,
} from "@/lib/validations";
import type { Contribution, ReviewStatus, WorkEvidence } from "@/types/domain";

import { recordProjectActivity } from "@/modules/activity-feed";
import { recordAudit } from "@/modules/audit";

const contributionInclude = { evidence: true } as const;

export type ContributionFilters = {
  projectId?: string;
  memberId?: string;
  reviewStatus?: ReviewStatus;
};

async function loadContributionWithProject(id: string) {
  const contribution = await prisma.contribution.findUnique({
    where: { id },
    include: {
      evidence: true,
      project: { include: { members: true } },
      task: { select: { title: true } },
      member: { select: { name: true } },
    },
  });
  if (!contribution) {
    throw new NotFoundError("Contribution not found.");
  }
  return contribution;
}

async function assertContributionReadable(
  id: string,
  actor: Awaited<ReturnType<typeof requirePermission>>
) {
  const contribution = await loadContributionWithProject(id);

  if (
    !actor.institutionId ||
    contribution.project.institutionId !== actor.institutionId
  ) {
    throw new NotFoundError("Contribution not found.");
  }

  if (isInstitutionManager(actor.role)) return contribution;

  if (actor.role === "STUDENT") {
    if (contribution.memberId !== actor.id) {
      throw new NotFoundError("Contribution not found.");
    }
    return contribution;
  }

  // FACULTY: contributions in projects they can access.
  const projectIds = await getAccessibleProjectIds(actor);
  if (!projectIds.includes(contribution.projectId)) {
    throw new NotFoundError("Contribution not found.");
  }
  return contribution;
}

export async function listContributions(
  filters: ContributionFilters = {}
): Promise<Contribution[]> {
  const actor = await requirePermission("contribution:read");
  if (!actor.institutionId) return [];

  if (isInstitutionManager(actor.role)) {
    const contributions = await prisma.contribution.findMany({
      where: {
        projectId: filters.projectId,
        project: { institutionId: actor.institutionId },
        memberId: filters.memberId,
        reviewStatus: filters.reviewStatus
          ? toPrismaReviewStatus(filters.reviewStatus)
          : undefined,
      },
      include: contributionInclude,
      orderBy: { submittedAt: "desc" },
    });
    return contributions.map(toContribution);
  }

  if (actor.role === "FACULTY") {
    const projectIds = await getAccessibleProjectIds(actor);
    if (projectIds.length === 0) return [];
    const contributions = await prisma.contribution.findMany({
      where: {
        projectId: filters.projectId ? filters.projectId : { in: projectIds },
        project: { institutionId: actor.institutionId },
        memberId: filters.memberId,
        reviewStatus: filters.reviewStatus
          ? toPrismaReviewStatus(filters.reviewStatus)
          : undefined,
      },
      include: contributionInclude,
      orderBy: { submittedAt: "desc" },
    });
    return contributions.map(toContribution);
  }

  // STUDENT: own contributions only. Any client-supplied memberId is ignored.
  const contributions = await prisma.contribution.findMany({
    where: {
      projectId: filters.projectId,
      project: { institutionId: actor.institutionId },
      memberId: actor.id,
      reviewStatus: filters.reviewStatus
        ? toPrismaReviewStatus(filters.reviewStatus)
        : undefined,
    },
    include: contributionInclude,
    orderBy: { submittedAt: "desc" },
  });
  return contributions.map(toContribution);
}

export async function getContribution(id: string): Promise<Contribution> {
  const actor = await requirePermission("contribution:read");
  const contribution = await assertContributionReadable(id, actor);
  return toContribution(contribution);
}

export async function createContribution(
  input: CreateContributionInput
): Promise<Contribution> {
  const actor = await requirePermission("contribution:create");

  // Contributions record work done by the people the work was assigned to.
  // Faculty and administrators review work; they never submit it.
  if (actor.role !== "STUDENT") {
    throw new ForbiddenError(
      "Only students submit contributions. Faculty and administrators review them."
    );
  }

  const task = await prisma.task.findUnique({
    where: { id: input.taskId },
    select: {
      id: true,
      title: true,
      projectId: true,
      assignments: { select: { userId: true } },
    },
  });
  if (!task) {
    throw new NotFoundError("The linked task was not found.");
  }

  // Validates institution boundary + project membership.
  const access = await requireProjectAccess(task.projectId, "contribution:create");

  // Only the assignee can claim a task's work. Fairness only counts approved
  // contributions from the assignee, so anything else would be dead data.
  if (!task.assignments.some((assignment) => assignment.userId === actor.id)) {
    throw new ForbiddenError("You can only submit contributions for tasks assigned to you.");
  }

  const contribution = await prisma.contribution.create({
    data: {
      taskId: task.id,
      projectId: task.projectId,
      // The authenticated user is always the author. A client-supplied
      // memberId can never attribute work to somebody else.
      memberId: actor.id,
      description: input.description,
      evidence: {
        create: input.evidence.map((item) => ({
          type: item.type,
          url: item.url ?? null,
          description: item.description ?? null,
        })),
      },
    },
    include: contributionInclude,
  });

  await recordAudit({
    actorId: actor.id,
    institutionId: actor.institutionId,
    action: "contribution.create",
    resourceType: "Contribution",
    resourceId: contribution.id,
    metadata: { taskId: task.id, projectId: task.projectId },
  });
  await recordProjectActivity({
    actor,
    institutionId: actor.institutionId,
    projectId: task.projectId,
    projectName: access.project.name,
    action: "contribution.create",
    targetType: "Contribution",
    targetId: contribution.id,
    targetTitle: task.title,
  });

  return toContribution(contribution);
}

/**
 * Review is restricted to OWNER/ADMIN and authorized FACULTY. Students never
 * hold `contribution:review`, and nobody may approve their own contribution.
 */
export async function reviewContribution(
  id: string,
  input: ReviewContributionInput
): Promise<Contribution> {
  const actor = await requirePermission("contribution:review");
  const existing = await loadContributionWithProject(id);
  const access = await requireProjectAccess(existing.projectId, "contribution:review");

  if (existing.memberId === actor.id) {
    throw new ForbiddenError("You cannot review your own contribution.");
  }

  const contribution = await prisma.contribution.update({
    where: { id },
    data: {
      reviewStatus: toPrismaReviewStatus(input.reviewStatus),
      // Reviewer identity always comes from the session, not the request body.
      reviewedById: actor.id,
      reviewedAt: new Date(),
    },
    include: contributionInclude,
  });

  await recordAudit({
    actorId: actor.id,
    institutionId: actor.institutionId,
    action: "contribution.review",
    resourceType: "Contribution",
    resourceId: id,
    metadata: { reviewStatus: input.reviewStatus, authorId: existing.memberId },
  });
  await recordProjectActivity({
    actor,
    institutionId: actor.institutionId,
    projectId: existing.projectId,
    projectName: access.project.name,
    action: "contribution.review",
    targetType: "Contribution",
    targetId: id,
    targetTitle: existing.task.title,
    detail: `${existing.member.name}’s contribution marked ${input.reviewStatus}`,
  });

  return toContribution(contribution);
}

export async function addEvidence(
  contributionId: string,
  input: EvidenceInput
): Promise<WorkEvidence> {
  const actor = await requirePermission("contribution:create");
  const contribution = await loadContributionWithProject(contributionId);

  if (
    !actor.institutionId ||
    contribution.project.institutionId !== actor.institutionId
  ) {
    throw new NotFoundError("Contribution not found.");
  }

  const isAuthor = contribution.memberId === actor.id;
  if (isAuthor) {
    if (contribution.reviewStatus !== "Pending") {
      throw new ForbiddenError("Reviewed contributions can no longer be modified.");
    }
  } else {
    // Only managers/faculty with review authority may attach evidence elsewhere.
    await requireProjectAccess(contribution.projectId, "contribution:review");
  }

  const evidence = await prisma.workEvidence.create({
    data: {
      contributionId,
      type: input.type,
      url: input.url ?? null,
      description: input.description ?? null,
    },
  });

  await recordAudit({
    actorId: actor.id,
    institutionId: actor.institutionId,
    action: "contribution.evidence_add",
    resourceType: "WorkEvidence",
    resourceId: evidence.id,
    metadata: { contributionId },
  });
  await recordProjectActivity({
    actor,
    institutionId: actor.institutionId,
    projectId: contribution.projectId,
    projectName: contribution.project.name,
    action: "contribution.evidence_add",
    targetType: "Contribution",
    targetId: contributionId,
    targetTitle: contribution.task.title,
  });

  return toWorkEvidence(evidence);
}

export async function deleteContribution(id: string): Promise<void> {
  const actor = await requirePermission("contribution:read");
  const contribution = await loadContributionWithProject(id);

  if (
    !actor.institutionId ||
    contribution.project.institutionId !== actor.institutionId
  ) {
    throw new NotFoundError("Contribution not found.");
  }

  const isAuthor = contribution.memberId === actor.id;
  if (isAuthor) {
    if (contribution.reviewStatus !== "Pending") {
      throw new ForbiddenError("Reviewed contributions cannot be deleted.");
    }
  } else {
    await requireProjectAccess(contribution.projectId, "contribution:review");
  }

  await prisma.contribution.delete({ where: { id } });
  await recordAudit({
    actorId: actor.id,
    institutionId: actor.institutionId,
    action: "contribution.delete",
    resourceType: "Contribution",
    resourceId: id,
    metadata: { authorId: contribution.memberId },
  });
  await recordProjectActivity({
    actor,
    institutionId: actor.institutionId,
    projectId: contribution.projectId,
    projectName: contribution.project.name,
    action: "contribution.delete",
    targetType: "Contribution",
    targetId: id,
    targetTitle: contribution.task.title,
  });
}
