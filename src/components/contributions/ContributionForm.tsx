"use client";

import { useActionState } from "react";

import { ActionFeedback, SubmitButton } from "@/components/shared";
import { Field, Input, Select, Textarea } from "@/components/ui";
import {
  idleActionState,
  type ActionState,
  type Member,
  type Project,
  type Task,
} from "@/types";

export type ContributionFormProps = {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  tasks: Task[];
  members: Member[];
  projects: Project[];
  defaultMemberId?: string;
  defaultTaskId?: string;
};

/** Submit a contribution and (optionally) one evidence link in the same step. */
export function ContributionForm({
  action,
  tasks,
  members,
  projects,
  defaultMemberId,
  defaultTaskId,
}: ContributionFormProps) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    action,
    idleActionState
  );
  const errorFor = (name: string) => state.fields?.[name]?.[0];

  return (
    <form action={formAction} className="space-y-4">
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

      <Field label="Member" htmlFor="contribution-member" error={errorFor("memberId")}>
        <Select
          id="contribution-member"
          name="memberId"
          defaultValue={defaultMemberId ?? ""}
          required
        >
          <option value="" disabled>
            Select the contributing member
          </option>
          {members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name}
            </option>
          ))}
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