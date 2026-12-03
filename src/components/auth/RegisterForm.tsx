"use client";

import Link from "next/link";
import { useActionState } from "react";

import { ActionFeedback, SubmitButton } from "@/components/shared";
import { Field, Input } from "@/components/ui";
import { idleActionState, type ActionState } from "@/types";

export type RegisterFormProps = {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
};

export function RegisterForm({ action }: RegisterFormProps) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    action,
    idleActionState
  );
  const errorFor = (name: string) => state.fields?.[name]?.[0];

  return (
    <form action={formAction} className="space-y-4">
      <Field label="Full name" htmlFor="register-name" error={errorFor("name")}>
        <Input
          id="register-name"
          name="name"
          autoComplete="name"
          placeholder="Ada Lovelace"
          required
        />
      </Field>

      <Field label="Email" htmlFor="register-email" error={errorFor("email")}>
        <Input
          id="register-email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="ada@example.edu"
          required
        />
      </Field>

      <Field
        label="Password"
        htmlFor="register-password"
        error={errorFor("password")}
        hint="At least 8 characters."
      >
        <Input
          id="register-password"
          name="password"
          type="password"
          autoComplete="new-password"
          placeholder="••••••••"
          minLength={8}
          required
        />
      </Field>

      <Field
        label="Invitation token"
        htmlFor="register-invitation"
        error={errorFor("invitationToken")}
        hint="Optional. Required to join an existing institution as faculty or student. Public sign-up creates a student account with no institution."
      >
        <Input
          id="register-invitation"
          name="invitationToken"
          placeholder="Paste the one-time token from your invitation"
          autoComplete="off"
        />
      </Field>

      <ActionFeedback state={state} />

      <SubmitButton className="w-full">Create account</SubmitButton>

      <p className="text-center text-sm text-slate-500 dark:text-slate-400">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}
