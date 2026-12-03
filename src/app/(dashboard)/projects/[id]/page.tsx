import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { CalendarClock, Users } from "lucide-react";

import { ContributionForm, ContributionList } from "@/components/contributions";
import { MemberManager, ProjectForm } from "@/components/projects";
import { TaskForm, TaskList } from "@/components/tasks";
import {
  ExpandableForm,
  LoadingPanel,
  PageHeader,
  SubmitButton,
} from "@/components/shared";
import { Badge, Card } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { NotFoundError } from "@/lib/utils/errors";
import { formatDate } from "@/lib/utils/dates";
import {
  addProjectMemberAction,
  deleteProjectAction,
  getProject,
  removeProjectMemberAction,
  updateProjectAction,
} from "@/modules/projects";
import { listStudents } from "@/modules/students";
import { createTaskAction, listTasks } from "@/modules/tasks";
import {
  createContributionAction,
  listContributions,
} from "@/modules/contributions";
import type { ProjectStatus } from "@/types";

const STATUS_TONE: Record<ProjectStatus, "blue" | "green" | "neutral"> = {
  Active: "blue",
  Completed: "green",
  Archived: "neutral",
};

export default function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<LoadingPanel rows={5} />}>
      <ProjectDetailContent params={params} />
    </Suspense>
  );
}

async function ProjectDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const user = await requireUser();

  const project = await getProject(id).catch((error: unknown) => {
    if (error instanceof NotFoundError) notFound();
    throw error;
  });

  const [members, tasks, contributions] = await Promise.all([
    listStudents(user.institutionId),
    listTasks({ projectId: project.id }),
    listContributions({ projectId: project.id }),
  ]);

  const leader = members.find((member) => member.id === project.leaderId);

  return (
    <div className="space-y-6">
      <PageHeader
        title={project.name}
        description={project.description || "No description yet."}
        action={
          <Link
            href="/projects"
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Back to projects
          </Link>
        }
      />

      <div className="flex flex-wrap items-center gap-4 text-sm text-slate-500 dark:text-slate-400">
        <Badge tone={STATUS_TONE[project.status]}>{project.status}</Badge>
        <span className="flex items-center gap-1.5">
          <CalendarClock size={16} />
          {formatDate(project.deadline)}
        </span>
        <span className="flex items-center gap-1.5">
          <Users size={16} />
          {project.memberIds.length} member
          {project.memberIds.length === 1 ? "" : "s"}
        </span>
        <span>Leader: {leader ? leader.name : "Unassigned"}</span>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Project details
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Update the deadline, leader or lifecycle status.
          </p>

          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-semibold text-blue-600 hover:underline dark:text-blue-400">
              Edit project
            </summary>
            <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
              <ProjectForm
                action={updateProjectAction}
                members={members}
                project={project}
                submitLabel="Save changes"
              />
              <form action={deleteProjectAction} className="mt-3">
                <input type="hidden" name="id" value={project.id} />
                <SubmitButton variant="danger" className="w-full py-1.5 text-xs">
                  Delete project
                </SubmitButton>
              </form>
            </div>
          </details>
        </Card>

        <Card>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Members
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Everyone who can be assigned tasks in this project.
          </p>
          <div className="mt-4">
            <MemberManager
              projectId={project.id}
              members={members}
              memberIds={project.memberIds}
              leaderId={project.leaderId}
              addAction={addProjectMemberAction}
              removeAction={removeProjectMemberAction}
            />
          </div>
        </Card>
      </div>

      <ExpandableForm
        title="Tasks"
        description="Assign work and track progress for this project."
        triggerLabel="New task"
      >
        <TaskForm
          action={createTaskAction}
          projects={[project]}
          members={members}
          defaultProjectId={project.id}
        />
      </ExpandableForm>

      <TaskList tasks={tasks} projects={[project]} members={members} />

      <ExpandableForm
        title="Contributions"
        description="Submit the work and attach evidence for review."
        triggerLabel="New contribution"
      >
        <ContributionForm
          action={createContributionAction}
          tasks={tasks}
          members={members}
          projects={[project]}
          defaultMemberId={user.id}
        />
      </ExpandableForm>

      <ContributionList
        contributions={contributions}
        tasks={tasks}
        members={members}
        projects={[project]}
        currentUserId={user.id}
      />
    </div>
  );
}