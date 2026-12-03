import Link from "next/link";

import { ActivityFeed } from "@/components/activity";
import { Card, CardDescription, CardTitle } from "@/components/ui";
import type { ProjectActivityEntry } from "@/types";

/** The few most recent events; everything of yours lives under History. */
export function RecentActivity({
  entries,
  viewerId,
}: {
  entries: ProjectActivityEntry[];
  viewerId: string;
}) {
  return (
    <Card>
      <div className="mb-6 flex items-start justify-between gap-3">
        <div>
          <CardTitle>Recent Activity</CardTitle>
          <CardDescription>What your teams have been up to.</CardDescription>
        </div>
        <Link
          href="/history"
          className="shrink-0 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-100 dark:bg-blue-500/10 dark:text-blue-400"
        >
          View history
        </Link>
      </div>

      <ActivityFeed
        entries={entries}
        viewerId={viewerId}
        emptyMessage="Nothing has happened yet. Updates to tasks, contributions and projects will show up here."
      />
    </Card>
  );
}
