import "server-only";

import {
  requireAnalyticsScope,
  type AnalyticsScope,
} from "@/lib/auth/authorization";
import {
  toContribution,
  toMember,
  toProject,
  toTask,
} from "@/lib/mappers";
import { prisma } from "@/lib/prisma";
import {
  addDays,
  formatRelativeDay,
  isSameDay,
  startOfDay,
  WEEKDAY_LABELS,
} from "@/lib/utils/dates";
import type {
  Commitment,
  Contribution,
  DashboardAnalytics,
  FairnessReport,
  Member,
  Project,
  Task,
  WeeklyProgressPoint,
} from "@/types";

import { calculateProjectFairness } from "./fairness";

export type WorkspaceData = {
  projects: Project[];
  tasks: Task[];
  members: Member[];
  contributions: Contribution[];
};

type ScopedWorkspace = {
  scope: AnalyticsScope;
  userId: string;
  institutionId: string | null;
  projectIds: string[];
};

function emptyWorkspace(): WorkspaceData {
  return { projects: [], tasks: [], members: [], contributions: [] };
}

/**
 * Load analytics data for the actor's allowed scope.
 *
 * - institution: all projects/tasks/contributions in the institution
 * - project: only projects the faculty member owns/leads/manages/members
 * - own: the student's own projects, assigned tasks and own contributions
 */
async function loadScopedWorkspaceData(
  scoped: ScopedWorkspace
): Promise<WorkspaceData> {
  const { scope, userId, institutionId, projectIds } = scoped;
  if (!institutionId) return emptyWorkspace();

  if (scope !== "institution" && projectIds.length === 0) {
    return emptyWorkspace();
  }

  const projectWhere =
    scope === "institution"
      ? { institutionId }
      : { institutionId, id: { in: projectIds } };
  const taskWhere =
    scope === "institution"
      ? { project: { institutionId } }
      : scope === "project"
        ? { projectId: { in: projectIds }, project: { institutionId } }
        : {
            projectId: { in: projectIds },
            project: { institutionId },
            assignments: { some: { userId } },
          };
  const contributionWhere =
    scope === "institution"
      ? { project: { institutionId } }
      : scope === "project"
        ? { projectId: { in: projectIds }, project: { institutionId } }
        : { projectId: { in: projectIds }, project: { institutionId }, memberId: userId };

  const [projects, tasks, memberships, contributions] = await Promise.all([
    prisma.project.findMany({
      where: projectWhere,
      include: { members: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.task.findMany({
      where: taskWhere,
      include: { assignments: true, evidence: true },
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
    }),
    scope === "institution"
      ? null
      : prisma.projectMember.findMany({
          where: { projectId: { in: projectIds } },
          select: { userId: true },
        }),
    prisma.contribution.findMany({
      where: contributionWhere,
      include: { evidence: true },
      orderBy: { submittedAt: "desc" },
    }),
  ]);

  const userIds =
    scope === "institution"
      ? null
      : Array.from(new Set((memberships ?? []).map((member) => member.userId)));

  const users = await prisma.user.findMany({
    where:
      scope === "institution"
        ? { institutionId }
        : { institutionId, id: { in: userIds ?? [] } },
    orderBy: { name: "asc" },
  });

  return {
    projects: projects.map(toProject),
    tasks: tasks.map(toTask),
    members: users.map(toMember),
    contributions: contributions.map(toContribution),
  };
}

/** Kept for server-side callers that explicitly want institution-wide data. */

function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function buildWeeklyProgress(tasks: Task[]): WeeklyProgressPoint[] {
  const today = startOfDay(new Date());

  return Array.from({ length: 7 }, (_, index) => {
    const day = addDays(today, index - 6);
    const dayEnd = addDays(day, 1);

    const completedThatDay = tasks.filter(
      (task) =>
        task.completedAt !== null &&
        new Date(task.completedAt) >= day &&
        new Date(task.completedAt) < dayEnd
    ).length;

    const existedThatDay = tasks.filter(
      (task) => new Date(task.createdAt) < dayEnd
    ).length;

    const progress =
      existedThatDay > 0
        ? Math.round((completedThatDay / existedThatDay) * 100)
        : 0;

    return { day: WEEKDAY_LABELS[day.getDay()], progress };
  });
}

function buildStreak(tasks: Task[]): number {
  const completedDays = new Set(
    tasks
      .filter((task) => task.completedAt !== null)
      .map((task) => dayKey(new Date(task.completedAt as string)))
  );

  let cursor = startOfDay(new Date());
  if (!completedDays.has(dayKey(cursor))) {
    cursor = addDays(cursor, -1);
  }

  let streak = 0;
  while (completedDays.has(dayKey(cursor))) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

function buildCommitments(tasks: Task[], userId: string | null): Commitment[] {
  if (!userId) return [];
  const today = startOfDay(new Date());

  return tasks
    .filter((task) => task.assignedTo === userId)
    .filter(
      (task) =>
        (task.dueDate !== null && isSameDay(new Date(task.dueDate), today)) ||
        (task.completedAt !== null && isSameDay(new Date(task.completedAt), today))
    )
    .map((task) => ({
      id: task.id,
      title: task.title,
      detail:
        task.status === "Completed"
          ? "Completed today"
          : formatRelativeDay(task.dueDate ?? new Date()),
      done: task.status === "Completed",
    }));
}

/** Dashboard analytics scoped to the authenticated actor's permissions. */
export async function getDashboardAnalyticsForCurrentUser(): Promise<DashboardAnalytics> {
  const scoped = await requireAnalyticsScope();
  const { projects, tasks, members, contributions } = await loadScopedWorkspaceData({
    scope: scoped.scope,
    userId: scoped.user.id,
    institutionId: scoped.user.institutionId,
    projectIds: scoped.projectIds,
  });

  const today = startOfDay(new Date());
  const weekAhead = addDays(today, 7);

  const activeProjects = projects.filter((project) => project.status === "Active");
  const commitments = buildCommitments(tasks, scoped.user.id);
  const commitmentsCompleted = commitments.filter(
    (commitment) => commitment.done
  ).length;

  return {
    tasksCompleted: tasks.filter((task) => task.status === "Completed").length,
    tasksCompletedToday: tasks.filter(
      (task) =>
        task.completedAt !== null &&
        isSameDay(new Date(task.completedAt), today)
    ).length,
    activeGoals: tasks.filter((task) => task.status !== "Completed").length,
    goalsInProgress: tasks.filter((task) => task.status === "In Progress").length,
    activeProjects: activeProjects.length,
    projectsWithUpcomingDeadline: activeProjects.filter((project) => {
      const deadline = new Date(project.deadline);
      return deadline >= today && deadline <= weekAhead;
    }).length,
    streakDays: buildStreak(tasks),
    commitments,
    commitmentsCompleted,
    commitmentsTotal: commitments.length,
    weeklyProgress: buildWeeklyProgress(tasks),
    totals: {
      projects: projects.length,
      tasks: tasks.length,
      members: members.length,
      contributions: contributions.length,
      pendingReviews: contributions.filter(
        (contribution) => contribution.reviewStatus === "Pending"
      ).length,
    },
  };
}

/** Fairness reports scoped to the authenticated actor's permissions. */
export async function getFairnessReportsForCurrentUser(): Promise<FairnessReport[]> {
  const scoped = await requireAnalyticsScope();
  const { projects, tasks, members, contributions } = await loadScopedWorkspaceData({
    scope: scoped.scope,
    userId: scoped.user.id,
    institutionId: scoped.user.institutionId,
    projectIds: scoped.projectIds,
  });

  return projects.map((project) => ({
    project,
    fairness: calculateProjectFairness(project, members, tasks, contributions),
  }));
}
