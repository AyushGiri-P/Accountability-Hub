import Link from "next/link";
import { CheckSquare, UserRound } from "lucide-react";

import { EmptyState, SubmitButton } from "@/components/shared";
import { Badge, Card } from "@/components/ui";
import { formatRelativeDay } from "@/lib/utils/dates";
import {
  deleteTaskAction,
  setTaskStatusAction,
  updateTaskAction,
} from "@/modules/tasks/task.actions";
import type { Member, Project, Task, TaskStatus } from "@/types";

import { TaskForm } from "./TaskForm";
import { TaskStatusControl } from "./TaskStatusControl";

const COLUMNS: { status: TaskStatus; tone: "neutral" | "blue" | "green" }[] = [
  { status: "To Do", tone: "neutral" },
  { status: "In Progress", tone: "blue" },
  { status: "Completed", tone: "green" },
];

const PRIORITY_TONE = {
  Low: "neutral",
  Medium: "amber",
  High: "red",
} as const;

export type TaskListProps = {
  tasks: Task[];
  projects: Project[];
  members: Member[];
  /** True for OWNER/ADMIN/authorized FACULTY. */
  canManageTasks: boolean;
  /** True when the role may move tasks (managers/faculty or assigned students). */
  canUpdateOwnStatus: boolean;
  currentUserId: string;
};

/** Kanban-style task board driven entirely by server-rendered data. */
export function TaskList({
  tasks,
  projects,
  members,
  canManageTasks,
  canUpdateOwnStatus,
  currentUserId,
}: TaskListProps) {
  // Names are looked up in `members` (everyone), but only students can be given
  // work, so the edit form must not offer anyone else.
  const assignableMembers = members.filter((member) => member.role === "STUDENT");

  if (tasks.length === 0) {
    return (
      <EmptyState
        icon={CheckSquare}
        title="No tasks yet"
        description="Create a task to assign work, track effort points and start collecting contributions."
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
      {COLUMNS.map((column) => {
        const columnTasks = tasks.filter((task) => task.status === column.status);

        return (
          <section key={column.status} className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-white">
                {column.status}
                <Badge tone={column.tone}>{columnTasks.length}</Badge>
              </h2>
            </div>

            {columnTasks.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                Nothing here.
              </p>
            ) : (
              columnTasks.map((task) => {
                const project = projects.find((item) => item.id === task.projectId);
                const assignee = members.find((member) => member.id === task.assignedTo);

                return (
                  <Card key={task.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {task.title}
                        </p>
                        {project ? (
                          <Link
                            href={`/projects/${project.id}`}
                            className="mt-1 block truncate text-xs text-blue-600 hover:underline dark:text-blue-400"
                          >
                            {project.name}
                          </Link>
                        ) : null}
                      </div>
                      <Badge tone={PRIORITY_TONE[task.priority]}>
                        {task.priority}
                      </Badge>
                    </div>

                    {task.description ? (
                      <p className="line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                        {task.description}
                      </p>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                      <span className="flex items-center gap-1.5">
                        <UserRound size={14} />
                        {assignee ? assignee.name : "Unassigned"}
                      </span>
                      <span>{formatRelativeDay(task.dueDate)}</span>
                      <span>{task.effortPoints} pts</span>
                    </div>

                    {canManageTasks ||
                    (canUpdateOwnStatus && task.assignedTo === currentUserId) ? (
                      <TaskStatusControl
                        taskId={task.id}
                        status={task.status}
                        action={setTaskStatusAction}
                      />
                    ) : null}

                    {canManageTasks ? (
                      <details className="group">
                        <summary className="cursor-pointer text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white">
                          Edit task
                        </summary>
                        <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                          <TaskForm
                            action={updateTaskAction}
                            projects={projects}
                            members={assignableMembers}
                            task={task}
                          />
                          <form action={deleteTaskAction} className="mt-3">
                            <input type="hidden" name="id" value={task.id} />
                            <SubmitButton
                              variant="danger"
                              className="w-full py-1.5 text-xs"
                            >
                              Delete task
                            </SubmitButton>
                          </form>
                        </div>
                      </details>
                    ) : null}
                  </Card>
                );
              })
            )}
          </section>
        );
      })}
    </div>
  );
}