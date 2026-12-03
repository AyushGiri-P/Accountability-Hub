import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";

import {
  Commitments,
  DashboardStats,
  FairnessMonitor,
  RecentActivity,
  WeeklyProgress,
} from "@/components/dashboard";
import { LoadingPanel, PageHeader } from "@/components/shared";
import { requireUser } from "@/lib/auth";
import { listRecentActivity } from "@/modules/activity-feed";
import {
  getDashboardAnalyticsForCurrentUser,
  getFairnessReportsForCurrentUser,
} from "@/modules/analytics";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Your projects, commitments and contribution fairness at a glance."
      />

      <Suspense fallback={<LoadingPanel rows={5} />}>
        <DashboardContent />
      </Suspense>
    </div>
  );
}

async function DashboardContent() {
  await connection();
  const user = await requireUser();

  const [analytics, reports, recentActivity] = await Promise.all([
    getDashboardAnalyticsForCurrentUser(),
    getFairnessReportsForCurrentUser(),
    listRecentActivity(3),
  ]);

  return (
    <>
      <DashboardStats analytics={analytics} />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Commitments analytics={analytics} />
        <WeeklyProgress data={analytics.weeklyProgress} />
      </div>

      <RecentActivity entries={recentActivity} viewerId={user.id} />

      <FairnessMonitor reports={reports} />
    </>
  );
}
