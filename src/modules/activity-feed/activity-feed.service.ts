import "server-only";

import type { Prisma } from "@prisma/client";

import {
  getAccessibleProjectIds,
  requirePermission,
  requireProjectAccess,
} from "@/lib/auth/authorization";
import { isInstitutionManager } from "@/lib/auth/permissions";
import { toProjectActivityEntry } from "@/lib/mappers";
import { prisma } from "@/lib/prisma";
import type {
  ProjectActivityActionValue,
  ProjectActivityTargetValue,
} from "@/types/enums";
import type { ProjectActivityEntry } from "@/types/domain";

const include = {
  actor: { select: { name: true } },
  project: { select: { name: true } },
} as const;

export const DEFAULT_HISTORY_PAGE_SIZE = 25;
export const MAX_HISTORY_ENTRIES = 200;

export type ProjectActivityInput = {
  actor: { id: string; name: string };
  institutionId: string | null;
  projectId: string | null;
  projectName: string | null;
  action: ProjectActivityActionValue;
  targetType: ProjectActivityTargetValue;
  targetId?: string | null;
  targetTitle?: string | null;
  detail?: string | null;
};

function clampLimit(limit: number | undefined, fallback: number): number {
  return Math.min(Math.max(Math.trunc(limit ?? fallback), 1), MAX_HISTORY_ENTRIES);
}

/**
 * Append one entry to the activity feed.
 *
 * Best-effort, exactly like `recordAudit`: a failure to write the feed is
 * logged but never rolls back or blocks the change the user actually made.
 * Callers pass the facts; the sentence is built at read time.
 */
export async function recordProjectActivity(
  input: ProjectActivityInput
): Promise<void> {
  try {
    await prisma.projectActivity.create({
      data: {
        institutionId: input.institutionId,
        projectId: input.projectId,
        actorId: input.actor.id,
        actorName: input.actor.name,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId ?? null,
        targetTitle: input.targetTitle ?? null,
        projectName: input.projectName,
        detail: input.detail ?? null,
      },
    });
  } catch (error) {
    console.error("[activity-feed] failed to record entry:", error);
  }
}

/**
 * Newest activity the actor is allowed to see, for the dashboard.
 *
 * - OWNER/ADMIN: everything in their institution.
 * - FACULTY / STUDENT: activity in projects they can access, plus their own
 *   actions (which keeps entries about a project they have since left or that
 *   was deleted).
 */
export async function listRecentActivity(
  limit = 3
): Promise<ProjectActivityEntry[]> {
  const actor = await requirePermission("project:read");
  if (!actor.institutionId) return [];

  const where: Prisma.ProjectActivityWhereInput = { institutionId: actor.institutionId };
  if (!isInstitutionManager(actor.role)) {
    const projectIds = await getAccessibleProjectIds(actor);
    where.OR = [{ projectId: { in: projectIds } }, { actorId: actor.id }];
  }

  const records = await prisma.projectActivity.findMany({
    where,
    include,
    orderBy: { createdAt: "desc" },
    take: clampLimit(limit, 3),
  });
  return records.map(toProjectActivityEntry);
}

/** The actor's own activity across every project, newest first. */
export async function listMyHistory(
  options: { limit?: number } = {}
): Promise<{ entries: ProjectActivityEntry[]; hasMore: boolean }> {
  const actor = await requirePermission("project:read");
  if (!actor.institutionId) return { entries: [], hasMore: false };

  const limit = clampLimit(options.limit, DEFAULT_HISTORY_PAGE_SIZE);
  const records = await prisma.projectActivity.findMany({
    where: { institutionId: actor.institutionId, actorId: actor.id },
    include,
    orderBy: { createdAt: "desc" },
    take: limit + 1,
  });

  return {
    entries: records.slice(0, limit).map(toProjectActivityEntry),
    hasMore: records.length > limit,
  };
}

/** Activity for one project. Access is checked with `requireProjectAccess`. */
export async function listProjectActivity(
  projectId: string,
  limit = 15
): Promise<ProjectActivityEntry[]> {
  await requireProjectAccess(projectId, "project:read");

  const records = await prisma.projectActivity.findMany({
    where: { projectId },
    include,
    orderBy: { createdAt: "desc" },
    take: clampLimit(limit, 15),
  });
  return records.map(toProjectActivityEntry);
}
