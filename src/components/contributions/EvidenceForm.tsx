"use client";

import { useActionState } from "react";

import { ActionFeedback, SubmitButton } from "@/components/shared";
import { Field, Input, Select } from "@/components/ui";
import { idleActionState, type ActionState } from "@/types";

export type EvidenceFormProps = {
  contributionId: string;
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
};

/** Attach an additional evidence item to an existing contribution. */
export function EvidenceForm({ contributionId, action }: EvidenceFormProps) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    action,
    idleActionState
  );
  const errorFor = (name: string) => state.fields?.[name]?.[0];

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="id" value={contributionId} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Field label="Type" error={errorFor("type")}>
          <Select name="type" defaultValue="Link">
            <option value="Link">Link</option>
            <option value="File">File</option>
            <option value="Commit">Commit</option>
            <option value="Document">Document</option>
          </Select>
        </Field>

        <div className="sm:col-span-2">
          <Field label="URL" error={errorFor("url")}>
            <Input
              name="url"
              type="url"
              placeholder="https://..."
              required
            />
          </Field>
        </div>
      </div>

      <Field label="Note" error={errorFor("description")}>
        <Input name="description" placeholder="What does this evidence show?" />
      </Field>

      <ActionFeedback state={state} />

      <SubmitButton variant="secondary" className="py-1.5 text-xs">
        Attach evidence
      </SubmitButton>
    </form>
  );
}