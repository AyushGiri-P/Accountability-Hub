import "server-only";

import {
  toContribution,
  toPrismaReviewStatus,
  toWorkEvidence,
} from "@/lib/mappers";
import { prisma } from "@/lib/prisma";
import { NotFoundError } from "@/lib/utils/errors";
import type {
  CreateContributionInput,
  EvidenceInput,
  ReviewContributionInput,
} from "@/lib/validations";
import type { Contribution, ReviewStatus, WorkEvidence } from "@/types/domain";

const contributionInclude = { evidence: true } as const;

export type ContributionFilters = {
  projectId?: string;
  memberId?: string;
  reviewStatus?: ReviewStatus;
  institutionId?: string | null;
};

export async function listContributions(
  filters: ContributionFilters = {}
): Promise<Contribution[]> {
  const contributions = await prisma.contribution.findMany({
    where: {
      projectId: filters.projectId,
      project: filters.institutionId
        ? { institutionId: filters.institutionId }
        : undefined,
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

export async function getContribution(id: string): Promise<Contribution> {
  const contribution = await prisma.contribution.findUnique({
    where: { id },
    include: contributionInclude,
  });
  if (!contribution) {
    throw new NotFoundError("Contribution not found.");
  }
  return toContribution(contribution);
}

export async function createContribution(
  input: CreateContributionInput
): Promise<Contribution> {
  const task = await prisma.task.findUnique({
    where: { id: input.taskId },
    select: { id: true, projectId: true },
  });
  if (!task) {
    throw new NotFoundError("The linked task was not found.");
  }

  const contribution = await prisma.contribution.create({
    data: {
      taskId: task.id,
      projectId: task.projectId,
      memberId: input.memberId,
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

  return toContribution(contribution);
}

export async function reviewContribution(
  id: string,
  input: ReviewContributionInput
): Promise<Contribution> {
  await getContribution(id);
  const contribution = await prisma.contribution.update({
    where: { id },
    data: {
      reviewStatus: toPrismaReviewStatus(input.reviewStatus),
      reviewedById: input.reviewedBy ?? null,
      reviewedAt: new Date(),
    },
    include: contributionInclude,
  });
  return toContribution(contribution);
}

export async function addEvidence(
  contributionId: string,
  input: EvidenceInput
): Promise<WorkEvidence> {
  await getContribution(contributionId);
  const evidence = await prisma.workEvidence.create({
    data: {
      contributionId,
      type: input.type,
      url: input.url ?? null,
      description: input.description ?? null,
    },
  });
  return toWorkEvidence(evidence);
}

export async function deleteContribution(id: string): Promise<void> {
  await getContribution(id);
  await prisma.contribution.delete({ where: { id } });
}
