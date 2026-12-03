import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import {
  BookOpen,
  CheckSquare,
  FolderKanban,
  ShieldCheck,
} from "lucide-react";

import { FairnessMonitor, StatCard } from "@/components/dashboard";
import { LoadingPanel, PageHeader } from "@/components/shared";
import { requireUser } from "@/lib/auth";
import {
  getDashboardAnalyticsForCurrentUser,
  getFairnessReportsForCurrentUser,
} from "@/modules/analytics";

export const metadata: Metadata = { title: "Analytics" };

export default function AnalyticsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description="Workspace totals and per-project contribution fairness, scoped to your access."
      />

      <Suspense fallback={<LoadingPanel rows={5} />}>
        <AnalyticsContent />
      </Suspense>
    </div>
  );
}

async function AnalyticsContent() {
  await connection();
  await requireUser();

  const [analytics, reports] = await Promise.all([
    getDashboardAnalyticsForCurrentUser(),
    getFairnessReportsForCurrentUser(),
  ]);

  const { totals } = analytics;
  const fairProjects = reports.filter(
    (report) => report.fairness.belowMinimum.length === 0
  ).length;

  return (
    <>
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Projects"
          value={String(totals.projects)}
          description={`${analytics.activeProjects} active`}
          icon={FolderKanban}
        />
        <StatCard
          title="Tasks"
          value={String(totals.tasks)}
          description={`${analytics.tasksCompleted} completed`}
          icon={CheckSquare}
        />
        <StatCard
          title="Contributions"
          value={String(totals.contributions)}
          description={`${totals.pendingReviews} pending review`}
          icon={BookOpen}
        />
        <StatCard
          title="Fair projects"
          value={reports.length === 0 ? "—" : `${fairProjects}/${reports.length}`}
          description="Every member meets the minimum share"
          icon={ShieldCheck}
        />
      </section>

      <FairnessMonitor reports={reports} />
    </>
  );
}
