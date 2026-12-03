"use client";

import { useActionState } from "react";

import { ActionFeedback, SubmitButton } from "@/components/shared";
import { Field, Input, Select, Textarea } from "@/components/ui";
import { toDateInputValue } from "@/lib/utils/dates";
import { idleActionState, type ActionState, type Member, type Project } from "@/types";

export type ProjectFormProps = {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  members: Member[];
  project?: Project;
  submitLabel?: string;
};

export function ProjectForm({
  action,
  members,
  project,
  submitLabel = "Create project",
}: ProjectFormProps) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    action,
    idleActionState
  );
  const errorFor = (name: string) => state.fields?.[name]?.[0];

  // Faculty supervise projects; only students can be the project lead.
  const leaderOptions = members.filter((member) => member.role === "STUDENT");

  return (
    <form action={formAction} className="space-y-4">
      {project ? <input type="hidden" name="id" value={project.id} /> : null}

      <Field label="Project name" htmlFor="project-name" error={errorFor("name")}>
        <Input
          id="project-name"
          name="name"
          defaultValue={project?.name ?? ""}
          placeholder="Team research project"
          required
        />
      </Field>

      <Field label="Description" error={errorFor("description")}>
        <Textarea
          name="description"
          rows={3}
          defaultValue={project?.description ?? ""}
          placeholder="What is this project about?"
        />
      </Field>

      <Field label="Deadline" error={errorFor("deadline")}>
        <Input
          type="date"
          name="deadline"
          defaultValue={toDateInputValue(project?.deadline)}
          required
        />
      </Field>

      <Field label="Project leader" error={errorFor("leaderId")}>
        <Select name="leaderId" defaultValue={project?.leaderId ?? ""}>
          <option value="">Unassigned</option>
          {leaderOptions.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name}
            </option>
          ))}
        </Select>
      </Field>

      {project ? (
        <Field label="Status" error={errorFor("status")}>
          <Select name="status" defaultValue={project.status}>
            <option value="Active">Active</option>
            <option value="Completed">Completed</option>
            <option value="Archived">Archived</option>
          </Select>
        </Field>
      ) : (
        <Field
          label="Members"
          hint="Hold Ctrl (Windows) or Cmd (macOS) to select more than one."
        >
          <select
            name="memberIds"
            multiple
            className="h-32 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            {members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name} · {member.email}
              </option>
            ))}
          </select>
        </Field>
      )}

      <ActionFeedback state={state} />

      <SubmitButton className="w-full">{submitLabel}</SubmitButton>
    </form>
  );
}
