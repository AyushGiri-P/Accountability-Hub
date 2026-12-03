"use client";

import { useActionState } from "react";

import { ActionFeedback, SubmitButton } from "@/components/shared";
import { Field, Input, Select, Textarea } from "@/components/ui";
import {
  idleActionState,
  type ActionState,
  type Project,
  type Task,
} from "@/types";

export type ContributionFormProps = {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  tasks: Task[];
  projects: Project[];
  /** The authenticated user. Contributions are always attributed to them. */
  defaultMemberId?: string;
  currentUserName?: string;
  defaultTaskId?: string;
};

/** Submit a contribution and (optionally) one evidence link in the same step. */
export function ContributionForm({
  action,
  tasks,
  projects,
  defaultMemberId,
  currentUserName,
  defaultTaskId,
}: ContributionFormProps) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    action,
    idleActionState
  );
  const errorFor = (name: string) => state.fields?.[name]?.[0];

  return (
    <form action={formAction} className="space-y-4">
      {defaultMemberId ? (
        <input type="hidden" name="memberId" value={defaultMemberId} />
      ) : null}

      <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-600 dark:bg-slate-900 dark:text-slate-300">
        Contributing as{" "}
        <span className="font-semibold">{currentUserName ?? "your account"}</span>
        . Work is always recorded against the signed-in user.
      </p>

      <Field label="Task" htmlFor="contribution-task" error={errorFor("taskId")}>
        <Select
          id="contribution-task"
          name="taskId"
          defaultValue={defaultTaskId ?? ""}
          required
        >
          <option value="" disabled>
            Select the task you worked on
          </option>
          {tasks.map((task) => {
            const project = projects.find((item) => item.id === task.projectId);
            return (
              <option key={task.id} value={task.id}>
                {task.title}
                {project ? ` · ${project.name}` : ""}
              </option>
            );
          })}
        </Select>
      </Field>

      <Field
        label="What did you do?"
        htmlFor="contribution-description"
        error={errorFor("description")}
      >
        <Textarea
          id="contribution-description"
          name="description"
          rows={3}
          placeholder="Describe the work, decisions and outcomes."
          required
        />
      </Field>

      <Field
        label="Evidence link"
        htmlFor="contribution-evidence"
        error={errorFor("evidence.0.url")}
        hint="Optional. A pull request, document or design file that proves the work."
      >
        <Input
          id="contribution-evidence"
          name="evidenceUrl"
          type="url"
          placeholder="https://github.com/org/repo/pull/42"
        />
      </Field>

      <ActionFeedback state={state} />

      <SubmitButton className="w-full">Submit contribution</SubmitButton>
    </form>
  );
}
