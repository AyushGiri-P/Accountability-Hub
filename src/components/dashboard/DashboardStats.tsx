import { CheckSquare, Flame, FolderKanban, Target } from "lucide-react";

import type { DashboardAnalytics } from "@/types";

import { StatCard } from "./StatCard";

export function DashboardStats({ analytics }: { analytics: DashboardAnalytics }) {
  const stats = [
    {
      title: "Tasks Completed",
      value: String(analytics.tasksCompleted),
      description: `${analytics.tasksCompletedToday} completed today`,
      icon: CheckSquare,
    },
    {
      title: "Current Streak",
      value: `${analytics.streakDays} ${analytics.streakDays === 1 ? "day" : "days"}`,
      description:
        analytics.streakDays > 0
          ? "Keep the momentum going!"
          : "Complete a task to start a streak.",
      icon: Flame,
    },
    {
      title: "Active Goals",
      value: String(analytics.activeGoals),
      description: `${analytics.goalsInProgress} in progress`,
      icon: Target,
    },
    {
      title: "Active Projects",
      value: String(analytics.activeProjects),
      description: `${analytics.projectsWithUpcomingDeadline} deadlines approaching`,
      icon: FolderKanban,
    },
  ];

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map((stat) => (
        <StatCard key={stat.title} {...stat} />
      ))}
    </section>
  );
}
