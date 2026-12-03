import Link from "next/link";
import { CalendarClock, Users } from "lucide-react";

import { Badge, Card } from "@/components/ui";
import { formatDate } from "@/lib/utils/dates";
import type { Member, Project } from "@/types";

const STATUS_TONE = {
  Active: "blue",
  Completed: "green",
  Archived: "neutral",
} as const;

export function ProjectCard({
  project,
  members,
}: {
  project: Project;
  members: Member[];
}) {
  const projectMembers = members.filter((member) =>
    project.memberIds.includes(member.id)
  );

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Link
            href={`/projects/${project.id}`}
            className="text-base font-bold text-slate-900 hover:text-blue-600 dark:text-white dark:hover:text-blue-400"
          >
            {project.name}
          </Link>
          <p className="mt-1 line-clamp-2 text-sm text-slate-500 dark:text-slate-400">
            {project.description || "No description yet."}
          </p>
        </div>
        <Badge tone={STATUS_TONE[project.status]}>{project.status}</Badge>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
        <span className="flex items-center gap-1.5">
          <CalendarClock size={15} />
          {formatDate(project.deadline)}
        </span>
        <span className="flex items-center gap-1.5">
          <Users size={15} />
          {projectMembers.length} member
          {projectMembers.length === 1 ? "" : "s"}
        </span>
      </div>
    </Card>
  );
}
