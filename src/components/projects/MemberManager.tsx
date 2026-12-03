"use client";

import { useActionState } from "react";

import { ActionFeedback, SubmitButton } from "@/components/shared";
import { Badge, Field, Select } from "@/components/ui";
import {
  idleActionState,
  type ActionState,
  type Member,
} from "@/types";

export type MemberManagerProps = {
  projectId: string;
  members: Member[];
  memberIds: string[];
  leaderId: string | null;
  addAction: (state: ActionState, formData: FormData) => Promise<ActionState>;
  removeAction: (formData: FormData) => Promise<void>;
};

/** Add or remove project members without leaving the project page. */
export function MemberManager({
  projectId,
  members,
  memberIds,
  leaderId,
  addAction,
  removeAction,
}: MemberManagerProps) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    addAction,
    idleActionState
  );
  const errorFor = (name: string) => state.fields?.[name]?.[0];

  const projectMembers = members.filter((member) => memberIds.includes(member.id));
  const available = members.filter((member) => !memberIds.includes(member.id));

  return (
    <div className="space-y-4">
      <ul className="space-y-2">
        {projectMembers.length === 0 ? (
          <li className="text-sm text-slate-500 dark:text-slate-400">
            No members assigned yet.
          </li>
        ) : (
          projectMembers.map((member) => (
            <li
              key={member.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 px-3 py-2 dark:border-slate-800"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-800 dark:text-white">
                  {member.name}
                </p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {member.email}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {member.id === leaderId ? <Badge tone="blue">Leader</Badge> : null}
                {member.id === leaderId ? null : (
                  <form action={removeAction}>
                    <input type="hidden" name="id" value={projectId} />
                    <input type="hidden" name="memberId" value={member.id} />
                    <SubmitButton
                      variant="ghost"
                      className="px-2 py-1 text-xs text-red-600"
                    >
                      Remove
                    </SubmitButton>
                  </form>
                )}
              </div>
            </li>
          ))
        )}
      </ul>

      {available.length > 0 ? (
        <form action={formAction} className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <input type="hidden" name="id" value={projectId} />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Add member" error={errorFor("memberId")}>
              <Select name="memberId" required defaultValue="">
                <option value="" disabled>
                  Select a student
                </option>
                {available.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Project role" error={errorFor("role")}>
              <Select name="role" defaultValue="MEMBER">
                <option value="MEMBER">Member</option>
                <option value="PROJECT_LEAD">Project lead</option>
                <option value="FACULTY">Faculty supervisor</option>
              </Select>
            </Field>
          </div>

          <ActionFeedback state={state} />

          <SubmitButton variant="secondary" className="w-full py-1.5 text-xs">
            Add to project
          </SubmitButton>
        </form>
      ) : (
        <p className="border-t border-slate-100 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          Every student in the workspace is already a project member.
        </p>
      )}
    </div>
  );
}