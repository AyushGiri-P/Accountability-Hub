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

  const [projects, members, tasks, contributions] = await Promise.all([
    listProjects(user.institutionId),
    listStudents(user.institutionId),
    listTasks({ institutionId: user.institutionId }),
    listContributions({ institutionId: user.institutionId }),
  ]);

  if (tasks.length === 0) {
    return (
      <EmptyState
        title="Create a task first"
        description="Contributions are linked to tasks so effort can be verified fairly."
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
      <ExpandableForm
        title="Submit a contribution"
        description="Describe what you did and attach a link that proves it."
        triggerLabel="New contribution"
      >
        <ContributionForm
          action={createContributionAction}
          tasks={tasks}
          members={members}
          projects={projects}
          defaultMemberId={user.id}
        />
      </ExpandableForm>

      <ContributionList
        contributions={contributions}
        tasks={tasks}
        members={members}
        projects={projects}
        currentUserId={user.id}
      />
    </>
  );
}