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
        Set up a workspace for your institution and start tracking accountability.
      </CardDescription>

      <div className="mt-6">
        <RegisterForm action={registerAction} />
      </div>
    </Card>
  );
}