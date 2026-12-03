"use client";

import { useActionState } from "react";

import { ActionFeedback, SubmitButton } from "@/components/shared";
import { Field, Input, Select } from "@/components/ui";
import {
  idleActionState,
  type ActionState,
  type Member,
} from "@/types";

export type StudentFormProps = {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  student?: Member;
  submitLabel?: string;
};

/** Add a student to the workspace or edit their profile. */
export function StudentForm({ action, student, submitLabel }: StudentFormProps) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    action,
    idleActionState
  );
  const errorFor = (name: string) => state.fields?.[name]?.[0];

  return (
    <form action={formAction} className="space-y-4">
      {student ? <input type="hidden" name="id" value={student.id} /> : null}

      <Field label="Full name" htmlFor="student-name" error={errorFor("name")}>
        <Input
          id="student-name"
          name="name"
          defaultValue={student?.name ?? ""}
          placeholder="Ada Lovelace"
          required
        />
      </Field>

      <Field label="Email" htmlFor="student-email" error={errorFor("email")}>
        <Input
          id="student-email"
          name="email"
          type="email"
          defaultValue={student?.email ?? ""}
          placeholder="ada@example.edu"
          required
        />
      </Field>

      <Field label="Role" error={errorFor("role")}>
        <Select name="role" defaultValue={student?.role ?? "Member"}>
          <option value="Member">Member</option>
          <option value="Admin">Admin</option>
          <option value="Owner">Owner</option>
        </Select>
      </Field>

      <ActionFeedback state={state} />

      <SubmitButton className="w-full">
        {submitLabel ?? (student ? "Save student" : "Add student")}
      </SubmitButton>
    </form>
  );
}