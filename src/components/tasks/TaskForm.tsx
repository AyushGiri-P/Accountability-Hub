"use client";

import { useActionState, useState } from "react";

import { ActionFeedback, SubmitButton } from "@/components/shared";
import { Field, Input, Select, Textarea } from "@/components/ui";
import { toDateInputValue } from "@/lib/utils/dates";
import {
  idleActionState,
  type ActionState,
  type Member,
  type Project,
  type Task,
} from "@/types";

export type TaskFormProps = {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  projects: Project[];
  members: Member[];
  task?: Task;
  defaultProjectId?: string;
  submitLabel?: string;
};

/** Create/edit form for a task. The owning project is fixed once created. */
export function TaskForm({
  action,
  projects,
  members,
  task,
  defaultProjectId,
  submitLabel,
}: TaskFormProps) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    action,
    idleActionState
  );
  const errorFor = (name: string) => state.fields?.[name]?.[0];

  const [selectedProjectId, setSelectedProjectId] = useState(
    task?.projectId ?? defaultProjectId ?? projects[0]?.id ?? ""
  );
  const activeProjectId = task?.projectId ?? selectedProjectId;
  const project = projects.find((item) => item.id === activeProjectId);

  // Only students who belong to the selected project can be assigned; the
  // server rejects anyone else, so do not offer them.
  const assignees = members.filter(
    (member) =>
      member.role === "STUDENT" &&
      (project ? project.memberIds.includes(member.id) : false)
  );

  return (
    <form action={formAction} className="space-y-4">
      {task ? <input type="hidden" name="id" value={task.id} /> : null}

      {task ? (
        <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-600 dark:bg-slate-900 dark:text-slate-300">
          Project: <span className="font-semibold">{project?.name ?? "Unknown"}</span>
        </p>
      ) : (
        <Field label="Project" htmlFor="task-project" error={errorFor("projectId")}>
          <Select
            id="task-project"
            name="projectId"
            value={selectedProjectId}
            onChange={(event) => setSelectedProjectId(event.target.value)}
            required
          >
            <option value="" disabled>
              Select a project
            </option>
            {projects.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </Select>
        </Field>
      )}

      <Field label="Task title" htmlFor="task-title" error={errorFor("title")}>
        <Input
          id="task-title"
          name="title"
          defaultValue={task?.title ?? ""}
          placeholder="Draft the literature review"
          required
        />
      </Field>

      <Field label="Description" error={errorFor("description")}>
        <Textarea
          name="description"
          rows={2}
          defaultValue={task?.description ?? ""}
          placeholder="What needs to be done?"
        />
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Assignee" error={errorFor("assignedTo")}>
          <Select
            // Re-mount when the project changes so a stale assignee is dropped.
            key={activeProjectId}
            name="assignedTo"
            defaultValue={task?.assignedTo ?? ""}
          >
            <option value="">Unassigned</option>
            {assignees.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Priority" error={errorFor("priority")}>
          <Select name="priority" defaultValue={task?.priority ?? "Medium"}>
            <option value="Low">Low</option>
            <option value="Medium">Medium</option>
            <option value="High">High</option>
          </Select>
        </Field>

        <Field label="Status" error={errorFor("status")}>
          <Select name="status" defaultValue={task?.status ?? "To Do"}>
            <option value="To Do">To Do</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
          </Select>
        </Field>

        <Field label="Effort points" error={errorFor("effortPoints")}>
          <Input
            type="number"
            name="effortPoints"
            min={0}
            max={200}
            defaultValue={task?.effortPoints ?? 0}
          />
        </Field>
      </div>

      <Field
        label="Due date"
        error={errorFor("dueDate")}
        hint="Optional. Tasks due today appear in the dashboard commitments."
      >
        <Input
          type="date"
          name="dueDate"
          defaultValue={toDateInputValue(task?.dueDate)}
        />
      </Field>

      <ActionFeedback state={state} />

      <SubmitButton className="w-full">
        {submitLabel ?? (task ? "Save task" : "Create task")}
      </SubmitButton>
    </form>
  );
}