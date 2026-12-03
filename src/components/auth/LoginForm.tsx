"use client";

import Link from "next/link";
import { useActionState } from "react";

import { ActionFeedback, SubmitButton } from "@/components/shared";
import { Field, Input } from "@/components/ui";
import { idleActionState, type ActionState } from "@/types";

export type LoginFormProps = {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
};

export function LoginForm({ action }: LoginFormProps) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    action,
    idleActionState
  );
  const errorFor = (name: string) => state.fields?.[name]?.[0];

  return (
    <form action={formAction} className="space-y-4">
      <Field label="Email" htmlFor="login-email" error={errorFor("email")}>
        <Input
          id="login-email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.edu"
          required
        />
      </Field>

      <Field label="Password" htmlFor="login-password" error={errorFor("password")}>
        <Input
          id="login-password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          required
        />
      </Field>

      <ActionFeedback state={state} />

      <SubmitButton className="w-full">Sign in</SubmitButton>

      <p className="text-center text-sm text-slate-500 dark:text-slate-400">
        No account yet?{" "}
        <Link
          href="/register"
          className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
        >
          Create one
        </Link>
      </p>
    </form>
  );
}