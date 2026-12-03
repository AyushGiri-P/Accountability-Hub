import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";

import {
  ContributionForm,
  ContributionList,
} from "@/components/contributions";
import {
  EmptyState,
  ExpandableForm,
  LoadingPanel,
  PageHeader,
} from "@/components/shared";
import { requireUser } from "@/lib/auth";
import { hasPermission } from "@/lib/auth/permissions";
import {
  createContributionAction,
  listContributions,
} from "@/modules/contributions";
import { listProjects } from "@/modules/projects";
import { listStudents } from "@/modules/students";
import { listTasks } from "@/modules/tasks";

export const metadata: Metadata = { title: "Contributions" };

export default function ContributionsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Contributions"
        description="Submit work with evidence, then review what teammates delivered."
      />

      <Suspense fallback={<LoadingPanel rows={4} />}>
        <ContributionsContent />
      </Suspense>
    </div>
  );
}

async function ContributionsContent() {
  await connection();
  const user = await requireUser();
  const canReview = hasPermission(user.role, "contribution:review");

  const [projects, members, tasks, contributions] = await Promise.all([
    listProjects(),
    listStudents(),
    listTasks(),
    listContributions(),
  ]);

  // Only students submit contributions, and only for tasks assigned to them.
  const submittableTasks = tasks.filter((task) => task.assignedTo === user.id);
  const canSubmit = user.role === "STUDENT" && submittableTasks.length > 0;

  if (user.role === "STUDENT" && tasks.length === 0) {
    return (
      <EmptyState
        title="No tasks available"
        description="Contributions are linked to tasks. Ask a project manager to assign you one."
      >
        <Link
          href="/tasks"
          className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Go to tasks
        </Link>
      </EmptyState>
    );
  }

  return (
    <>
      {canSubmit ? (
        <ExpandableForm
          title="Submit a contribution"
          description="Describe what you did and attach a link that proves it."
          triggerLabel="New contribution"
        >
          <ContributionForm
            action={createContributionAction}
            tasks={submittableTasks}
            projects={projects}
            defaultMemberId={user.id}
            currentUserName={user.name}
          />
        </ExpandableForm>
      ) : null}

      <ContributionList
        contributions={contributions}
        tasks={tasks}
        members={members}
        projects={projects}
        currentUserId={user.id}
        canReview={canReview}
      />
    </>
  );
}
