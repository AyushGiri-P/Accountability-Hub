"use client";

import { useActionState } from "react";

import { ActionFeedback, SubmitButton } from "@/components/shared";
import { Field, Input, Select } from "@/components/ui";
import { createInvitationAction } from "@/modules/invitations/invitation.actions";
import { idleActionState, type ActionState } from "@/types";

/** OWNER/ADMIN only. Invitations can only grant FACULTY or STUDENT. */
export function InvitationForm() {
  const [state, formAction] = useActionState<ActionState, FormData>(
    createInvitationAction,
    idleActionState
  );
  const errorFor = (name: string) => state.fields?.[name]?.[0];

  return (
    <form action={formAction} className="space-y-4">
      <Field label="Email" htmlFor="invite-email" error={errorFor("email")}>
        <Input
          id="invite-email"
          name="email"
          type="email"
          placeholder="new.faculty@example.edu"
          required
        />
      </Field>

      <Field
        label="Invited role"
        error={errorFor("role")}
        hint="Owner and administrator accounts cannot be invited; ownership is transferred separately."
      >
        <Select name="role" defaultValue="STUDENT">
          <option value="STUDENT">Student</option>
          <option value="FACULTY">Faculty</option>
        </Select>
      </Field>

      <ActionFeedback state={state} />

      <SubmitButton className="w-full">Create invitation</SubmitButton>
    </form>
  );
}
