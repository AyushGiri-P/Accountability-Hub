import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";

import { ActivityFeed } from "@/components/activity";
import { LoadingPanel, PageHeader } from "@/components/shared";
import { Card } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import {
  DEFAULT_HISTORY_PAGE_SIZE,
  MAX_HISTORY_ENTRIES,
  listMyHistory,
} from "@/modules/activity-feed";

export const metadata: Metadata = { title: "History" };

export default function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ limit?: string }>;
}) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="History"
        description="Everything you have done across your projects, newest first."
      />

      <Suspense fallback={<LoadingPanel rows={5} />}>
        <HistoryContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function HistoryContent({
  searchParams,
}: {
  searchParams: Promise<{ limit?: string }>;
}) {
  await connection();
  const user = await requireUser();
  const { limit: rawLimit } = await searchParams;

  const parsed = Number.parseInt(rawLimit ?? "", 10);
  const limit = Number.isFinite(parsed)
    ? Math.min(Math.max(parsed, DEFAULT_HISTORY_PAGE_SIZE), MAX_HISTORY_ENTRIES)
    : DEFAULT_HISTORY_PAGE_SIZE;

  const { entries, hasMore } = await listMyHistory({ limit });
  const nextLimit = Math.min(limit + DEFAULT_HISTORY_PAGE_SIZE, MAX_HISTORY_ENTRIES);

  return (
    <Card>
      <ActivityFeed
        entries={entries}
        viewerId={user.id}
        emptyMessage="You have not done anything yet. Your task, contribution and project actions will be listed here."
      />

      {hasMore && limit < MAX_HISTORY_ENTRIES ? (
        <div className="mt-6 text-center">
          <Link
            href={`/history?limit=${nextLimit}`}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Show older activity
          </Link>
        </div>
      ) : null}
    </Card>
  );
}
