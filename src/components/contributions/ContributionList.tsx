import Link from "next/link";
import { BookOpen } from "lucide-react";

import { EmptyState } from "@/components/shared";
import { Badge, Card } from "@/components/ui";
import { formatDate } from "@/lib/utils/dates";
import { initials } from "@/lib/utils/strings";
import {
  addEvidenceAction,
  reviewContributionAction,
} from "@/modules/contributions/contribution.actions";
import type {
  Contribution,
  Member,
  Project,
  ReviewStatus,
  Task,
} from "@/types";

import { EvidenceForm } from "./EvidenceForm";
import { EvidenceList } from "./EvidenceList";
import { ReviewActions } from "./ReviewActions";

const REVIEW_TONE: Record<ReviewStatus, "amber" | "green" | "red"> = {
  Pending: "amber",
  Approved: "green",
  "Needs Changes": "red",
};

export type ContributionListProps = {
  contributions: Contribution[];
  tasks: Task[];
  members: Member[];
  projects: Project[];
  currentUserId?: string;
  /** OWNER/ADMIN or authorized FACULTY. */
  canReview?: boolean;
};

/** Feed of submitted work with inline evidence and review controls. */
export function ContributionList({
  contributions,
  tasks,
  members,
  projects,
  currentUserId,
  canReview = false,
}: ContributionListProps) {
  if (contributions.length === 0) {
    return (
      <EmptyState
        icon={BookOpen}
        title="No contributions yet"
        description="Submit your first contribution to start building a verified record of the team's work."
      />
    );
  }

  return (
    <div className="space-y-4">
      {contributions.map((contribution) => {
        const task = tasks.find((item) => item.id === contribution.taskId);
        const member = members.find((item) => item.id === contribution.memberId);
        const project = projects.find((item) => item.id === contribution.projectId);

        return (
          <Card key={contribution.id} className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-blue-700 dark:bg-blue-500/20 dark:text-blue-300">
                  {initials(member?.name ?? "?")}
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {member?.name ?? "Unknown member"}
                    {currentUserId === contribution.memberId ? (
                      <span className="ml-2 text-xs font-normal text-slate-500 dark:text-slate-400">
                        (you)
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {task ? task.title : "Task removed"}
                    {project ? (
                      <>
                        {" · "}
                        <Link
                          href={`/projects/${project.id}`}
                          className="text-blue-600 hover:underline dark:text-blue-400"
                        >
                          {project.name}
                        </Link>
                      </>
                    ) : null}
                    {" · "}
                    {formatDate(contribution.submittedAt)}
                  </p>
                </div>
              </div>

              <Badge tone={REVIEW_TONE[contribution.reviewStatus]}>
                {contribution.reviewStatus}
              </Badge>
            </div>

            <p className="whitespace-pre-line text-sm text-slate-700 dark:text-slate-300">
              {contribution.description}
            </p>

            <EvidenceList evidence={contribution.evidence} />

            <div className="flex flex-wrap items-start justify-between gap-4 border-t border-slate-100 pt-4 dark:border-slate-800">
              {currentUserId === contribution.memberId &&
              contribution.reviewStatus === "Pending" ? (
                <details className="min-w-0 flex-1">
                  <summary className="cursor-pointer text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white">
                    Attach more evidence
                  </summary>
                  <div className="mt-3 max-w-xl">
                    <EvidenceForm
                      contributionId={contribution.id}
                      action={addEvidenceAction}
                    />
                  </div>
                </details>
              ) : (
                <span />
              )}

              {canReview && currentUserId !== contribution.memberId ? (
                <ReviewActions
                  contributionId={contribution.id}
                  currentStatus={contribution.reviewStatus}
                  action={reviewContributionAction}
                />
              ) : null}
            </div>
          </Card>
        );
      })}
    </div>
  );
}