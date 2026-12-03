"use client";

import { useActionState } from "react";

import { ActionFeedback, SubmitButton } from "@/components/shared";
import { Field, Input, Select } from "@/components/ui";
import {
  assignableRoles,
  canManageInstitutionRole,
} from "@/lib/auth/permissions";
import {
  idleActionState,
  type ActionState,
  type InstitutionRole,
  type Member,
} from "@/types";

export type StudentFormProps = {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  student?: Member;
  submitLabel?: string;
  /** Role of the signed-in manager; controls which roles can be assigned. */
  actorRole?: InstitutionRole;
};

const ROLE_LABELS: Record<InstitutionRole, string> = {
  OWNER: "Owner",
  ADMIN: "Administrator",
  FACULTY: "Faculty",
  STUDENT: "Student",
};

/** Add a user to the institution or edit their profile. Managers only. */
export function StudentForm({
  action,
  student,
  submitLabel,
  actorRole = "ADMIN",
}: StudentFormProps) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    action,
    idleActionState
  );
  const errorFor = (name: string) => state.fields?.[name]?.[0];

  const showRoleField = student
    ? canManageInstitutionRole(actorRole, student.role)
    : assignableRoles(actorRole).length > 0;
  const roleOptions = assignableRoles(actorRole);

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

      {showRoleField ? (
        <Field
          label="Institution role"
          error={errorFor("role")}
          hint="Project leader is a project role and never grants institution admin rights."
        >
          <Select name="role" defaultValue={student?.role ?? "STUDENT"}>
            {roleOptions.map((role) => (
              <option key={role} value={role}>
                {ROLE_LABELS[role]}
              </option>
            ))}
          </Select>
        </Field>
      ) : (
        <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-600 dark:bg-slate-900 dark:text-slate-300">
          Role:{" "}
          <span className="font-semibold">
            {ROLE_LABELS[student?.role ?? "STUDENT"]}
          </span>
          {student?.role === "OWNER"
            ? " · Ownership transfer is a separate, owner-only action."
            : ""}
        </p>
      )}

      {student ? (
        <Field label="Account status" error={errorFor("isActive")}>
          <Select name="isActive" defaultValue={student.isActive ? "true" : "false"}>
            <option value="true">Active</option>
            <option value="false">Deactivated</option>
          </Select>
        </Field>
      ) : null}

      <ActionFeedback state={state} />

      <SubmitButton className="w-full">
        {submitLabel ?? (student ? "Save student" : "Add user")}
      </SubmitButton>
    </form>
  );
}
