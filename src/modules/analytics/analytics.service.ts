import "server-only";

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

/**
 * Load every record the analytics screens need for an institution (or the whole
 * workspace when no institution is provided) in a fixed number of queries.
 */
export async function loadWorkspaceData(
  institutionId?: string | null
): Promise<WorkspaceData> {
  const projectWhere = institutionId ? { institutionId } : undefined;
  const scopedWhere = institutionId
    ? { project: { institutionId } }
    : undefined;

  const [projects, tasks, users, contributions] = await Promise.all([
    prisma.project.findMany({
      where: projectWhere,
      include: { members: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.task.findMany({
      where: scopedWhere,
      include: { assignments: true, evidence: true },
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
    }),
    prisma.user.findMany({
      where: institutionId ? { institutionId } : undefined,
      orderBy: { name: "asc" },
    }),
    prisma.contribution.findMany({
      where: scopedWhere,
      include: { evidence: true },
      orderBy: { submittedAt: "desc" },
    }),
  ]);

  return {
    projects: projects.map(toProject),
    tasks: tasks.map(toTask),
    members: users.map(toMember),
    contributions: contributions.map(toContribution),
  };
}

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
  // A streak stays alive until the end of the day; if nothing was completed
  // today yet, the streak is measured from yesterday.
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

/** Aggregated figures powering the dashboard cards and activity panels. */
export async function getDashboardAnalytics(
  userId: string | null,
  institutionId?: string | null
): Promise<DashboardAnalytics> {
  const { projects, tasks, members, contributions } = await loadWorkspaceData(
    institutionId
  );

  const today = startOfDay(new Date());
  const weekAhead = addDays(today, 7);

  const activeProjects = projects.filter((project) => project.status === "Active");
  const commitments = buildCommitments(tasks, userId);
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

/** Fairness report for every project in scope. */
export async function getFairnessReports(
  institutionId?: string | null
): Promise<FairnessReport[]> {
  const { projects, tasks, members, contributions } = await loadWorkspaceData(
    institutionId
  );

  return projects.map((project) => ({
    project,
    fairness: calculateProjectFairness(project, members, tasks, contributions),
  }));
}
