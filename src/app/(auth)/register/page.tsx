import type { Metadata } from "next";

import { RegisterForm } from "@/components/auth";
import { Card, CardDescription, CardTitle } from "@/components/ui";
import { registerAction } from "@/modules/auth/auth.actions";

export const metadata: Metadata = { title: "Create account" };

export default function RegisterPage() {
  return (
    <Card>
      <CardTitle>Create your account</CardTitle>
      <CardDescription>
        Public sign-up creates an unprivileged student account. To join an
        institution as faculty or student, use the one-time invitation token
        provided by its owner or administrator.
      </CardDescription>

      <div className="mt-6">
        <RegisterForm action={registerAction} />
      </div>
    </Card>
  );
}
