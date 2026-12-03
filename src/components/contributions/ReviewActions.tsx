"use client";

import { useActionState } from "react";

import { ActionFeedback, SubmitButton } from "@/components/shared";
import { Select } from "@/components/ui";
import {
  idleActionState,
  type ActionState,
  type ReviewStatus,
} from "@/types";

export type ReviewActionsProps = {
  contributionId: string;
  currentStatus: ReviewStatus;
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
};

/** Approve or request changes on a contribution. */
export function ReviewActions({
  contributionId,
  currentStatus,
  action,
}: ReviewActionsProps) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    action,
    idleActionState
  );

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="id" value={contributionId} />
      <div>
        <label
          htmlFor={`review-${contributionId}`}
          className="mb-1 block text-xs font-semibold text-slate-500 dark:text-slate-400"
        >
          Review
        </label>
        <Select
          id={`review-${contributionId}`}
          name="reviewStatus"
          defaultValue={currentStatus}
          className="w-auto py-1.5 text-xs"
        >
          <option value="Pending">Pending</option>
          <option value="Approved">Approved</option>
          <option value="Needs Changes">Needs Changes</option>
        </Select>
      </div>
      <SubmitButton variant="secondary" className="px-3 py-1.5 text-xs">
        Save review
      </SubmitButton>
      {state.status !== "idle" ? (
        <div className="w-full">
          <ActionFeedback state={state} />
        </div>
      ) : null}
    </form>
  );
}