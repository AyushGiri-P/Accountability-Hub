import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";

import {
  EmptyState,
  ExpandableForm,
  LoadingPanel,
  PageHeader,
} from "@/components/shared";
import { TaskForm, TaskList } from "@/components/tasks";
import { requireUser } from "@/lib/auth";
import { listProjects } from "@/modules/projects";
import { listStudents } from "@/modules/students";
import { createTaskAction, listTasks } from "@/modules/tasks";

export const metadata: Metadata = { title: "Tasks" };

export default function TasksPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks"
        description="Assign work, set effort points and move tasks through the board."
      />

      <Suspense fallback={<LoadingPanel rows={4} />}>
        <TasksContent />
      </Suspense>
    </div>
  );
}

async function TasksContent() {
  await connection();
  const user = await requireUser();

  const [projects, members, tasks] = await Promise.all([
    listProjects(user.institutionId),
    listStudents(user.institutionId),
    listTasks({ institutionId: user.institutionId }),
  ]);

  if (projects.length === 0) {
    return (
      <EmptyState
        title="Create a project first"
        description="Tasks always belong to a project. Start one to unlock the task board."
      >
        <Link
          href="/projects"
          className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Go to projects
        </Link>
      </EmptyState>
    );
  }

  return (
    <>
      <ExpandableForm
        title="Create a task"
        description="Assign it to a project member and give it an effort value."
        triggerLabel="New task"
      >
        <TaskForm
          action={createTaskAction}
          projects={projects}
          members={members}
        />
      </ExpandableForm>

      <TaskList tasks={tasks} projects={projects} members={members} />
    </>
  );
}