import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { CalendarClock, Users } from "lucide-react";

import { ActivityFeed } from "@/components/activity";
import { ContributionForm, ContributionList } from "@/components/contributions";
import { MemberManager, ProjectForm } from "@/components/projects";
import { TaskForm, TaskList } from "@/components/tasks";
import {
  ExpandableForm,
  LoadingPanel,
  PageHeader,
  SubmitButton,
} from "@/components/shared";
import { Badge, Card, CardDescription, CardTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { requireProjectAccess } from "@/lib/auth/authorization";
import { hasPermission } from "@/lib/auth/permissions";
import { toProject } from "@/lib/mappers";
import { AppError } from "@/lib/utils/errors";
import { formatDate } from "@/lib/utils/dates";
import { listProjectActivity } from "@/modules/activity-feed";
import {
  addProjectMemberAction,
  deleteProjectAction,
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

  const access = await requireProjectAccess(id, "project:read").catch(
    (error: unknown) => {
      if (error instanceof AppError && (error.status === 403 || error.status === 404)) {
        notFound();
      }
      throw error;
    }
  );
  const project = toProject(access.project);

  const [members, tasks, contributions, activity] = await Promise.all([
    listStudents(),
    listTasks({ projectId: project.id }),
    listContributions({ projectId: project.id }),
    listProjectActivity(project.id, 10),
  ]);

  const isManager = user.role === "OWNER" || user.role === "ADMIN";
  const canManageProject = isManager || access.canManage;

  const canEditProject =
    canManageProject && hasPermission(user.role, "project:update");
  const canDeleteProject =
    canManageProject && hasPermission(user.role, "project:delete");
  const canManageMembers =
    canManageProject && hasPermission(user.role, "project:manage_members");
  const canCreateTask =
    canManageProject && hasPermission(user.role, "task:create");
  const canManageTasks =
    canManageProject && hasPermission(user.role, "task:update");
  const canReview =
    canManageProject && hasPermission(user.role, "contribution:review");

  const leader = members.find((member) => member.id === project.leaderId);
  const assignableMembers = members.filter((member) => member.role === "STUDENT");
  // Faculty supervise; only students lead and are given work.
  const leaderCandidates = assignableMembers;

  // Only students submit work, and only for tasks assigned to them.
  const submittableTasks = tasks.filter((task) => task.assignedTo === user.id);
  const canSubmitContribution =
    user.role === "STUDENT" && submittableTasks.length > 0;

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

          {canEditProject ? (
            <details className="mt-4">
              <summary className="cursor-pointer text-sm font-semibold text-blue-600 hover:underline dark:text-blue-400">
                Edit project
              </summary>
              <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
                <ProjectForm
                  action={updateProjectAction}
                  members={leaderCandidates}
                  project={project}
                  submitLabel="Save changes"
                />
                {canDeleteProject ? (
                  <form action={deleteProjectAction} className="mt-3">
                    <input type="hidden" name="id" value={project.id} />
                    <SubmitButton variant="danger" className="w-full py-1.5 text-xs">
                      Delete project
                    </SubmitButton>
                  </form>
                ) : null}
              </div>
            </details>
          ) : (
            <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
              You have read-only access to this project.
            </p>
          )}
        </Card>

        <Card>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Members
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Everyone who can be assigned tasks in this project.
          </p>
          <div className="mt-4">
            {canManageMembers ? (
              <MemberManager
                projectId={project.id}
                members={members}
                memberIds={project.memberIds}
                leaderId={project.leaderId}
                addAction={addProjectMemberAction}
                removeAction={removeProjectMemberAction}
              />
            ) : (
              <ul className="space-y-2">
                {members
                  .filter((member) => project.memberIds.includes(member.id))
                  .map((member) => (
                    <li
                      key={member.id}
                      className="rounded-xl border border-slate-100 px-3 py-2 text-sm text-slate-700 dark:border-slate-800 dark:text-slate-300"
                    >
                      {member.name}
                      {member.id === project.leaderId ? (
                        <Badge tone="blue">
                          <span className="ml-2">Leader</span>
                        </Badge>
                      ) : null}
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </Card>
      </div>

      <Card>
        <CardTitle>Activity</CardTitle>
        <CardDescription>The latest changes in this project.</CardDescription>
        <div className="mt-4">
          <ActivityFeed
            entries={activity}
            viewerId={user.id}
            showProjectLink={false}
            emptyMessage="No activity in this project yet."
          />
        </div>
      </Card>

      {canCreateTask ? (
        <ExpandableForm
          title="Tasks"
          description="Assign work and track progress for this project."
          triggerLabel="New task"
        >
          <TaskForm
            action={createTaskAction}
            projects={[project]}
            members={assignableMembers}
            defaultProjectId={project.id}
          />
        </ExpandableForm>
      ) : null}

      <TaskList
        tasks={tasks}
        projects={[project]}
        members={members}
        canManageTasks={canManageTasks}
        canUpdateOwnStatus={hasPermission(user.role, "task:update_own_status")}
        currentUserId={user.id}
      />

      {canSubmitContribution ? (
        <ExpandableForm
          title="Contributions"
          description="Submit the work and attach evidence for review."
          triggerLabel="New contribution"
        >
          <ContributionForm
            action={createContributionAction}
            tasks={submittableTasks}
            projects={[project]}
            defaultMemberId={user.id}
            currentUserName={user.name}
          />
        </ExpandableForm>
      ) : null}

      <ContributionList
        contributions={contributions}
        tasks={tasks}
        members={members}
        projects={[project]}
        currentUserId={user.id}
        canReview={canReview}
      />
    </div>
  );
}
