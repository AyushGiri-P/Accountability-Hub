import Link from "next/link";
import {
  CheckCircle2,
  FileCheck2,
  FolderKanban,
  ListChecks,
  UserMinus,
  UserPlus,
  type LucideIcon,
} from "lucide-react";

import { describeActivity } from "@/lib/activity-feed";
import { formatTimeAgo } from "@/lib/utils/dates";
import type { ProjectActivityEntry } from "@/types";

function iconFor(entry: ProjectActivityEntry): LucideIcon {
  switch (entry.action) {
    case "task.status_update":
      return CheckCircle2;
    case "contribution.create":
    case "contribution.review":
    case "contribution.evidence_add":
    case "contribution.delete":
      return FileCheck2;
    case "project.member_add":
      return UserPlus;
    case "project.member_remove":
      return UserMinus;
    case "project.create":
    case "project.update":
    case "project.delete":
      return FolderKanban;
    default:
      return ListChecks;
  }
}

export type ActivityFeedProps = {
  entries: ProjectActivityEntry[];
  /** Used to render the viewer's own events as "You". */
  viewerId: string;
  /** Hide the project link when the feed already sits inside that project. */
  showProjectLink?: boolean;
  emptyMessage?: string;
};

/** Plain, server-rendered list of activity entries with relative timestamps. */
export function ActivityFeed({
  entries,
  viewerId,
  showProjectLink = true,
  emptyMessage = "No activity yet.",
}: ActivityFeedProps) {
  if (entries.length === 0) {
    return (
      <p className="text-sm text-slate-500 dark:text-slate-400">{emptyMessage}</p>
    );
  }

  const now = new Date();

  return (
    <ul className="space-y-3">
      {entries.map((entry) => {
        const { actor, text, detail } = describeActivity(entry, viewerId);
        const Icon = iconFor(entry);

        return (
          <li
            key={entry.id}
            className="flex items-start gap-3 rounded-xl border border-slate-100 p-4 dark:border-slate-800"
          >
            <div className="mt-0.5 rounded-lg bg-blue-50 p-2 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
              <Icon size={16} />
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-sm text-slate-700 dark:text-slate-300">
                <span className="font-semibold text-slate-900 dark:text-white">
                  {actor}
                </span>{" "}
                {text}
              </p>
              {detail ? (
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {detail}
                </p>
              ) : null}
              {showProjectLink && entry.projectId ? (
                <Link
                  href={`/projects/${entry.projectId}`}
                  className="mt-1 inline-block text-xs text-blue-600 hover:underline dark:text-blue-400"
                >
                  Open project
                </Link>
              ) : null}
            </div>

            <time
              dateTime={entry.createdAt}
              title={new Date(entry.createdAt).toLocaleString("en-US")}
              className="shrink-0 text-xs text-slate-400"
            >
              {formatTimeAgo(entry.createdAt, now)}
            </time>
          </li>
        );
      })}
    </ul>
  );
}
