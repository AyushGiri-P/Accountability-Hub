import type { Metadata } from "next";

import { LoginForm } from "@/components/auth";
import { Card, CardDescription, CardTitle } from "@/components/ui";
import { loginAction } from "@/modules/auth/auth.actions";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <Card>
      <CardTitle>Welcome back</CardTitle>
      <CardDescription>
        Sign in to review projects, assign tasks and verify contributions.
      </CardDescription>

      <div className="mt-6">
        <LoginForm action={loginAction} />
      </div>
    </Card>
  );
}