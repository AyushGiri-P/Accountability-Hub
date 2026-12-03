"use server";

import { redirect } from "next/navigation";

import { createSession, destroySession } from "@/lib/auth";
import {
  actionStateFromError,
  formDataToObject,
  type ActionState,
} from "@/lib/utils/actions";
import { loginSchema, registerSchema } from "@/lib/validations";

import { authenticateUser, registerUser } from "./auth.service";

export async function registerAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const input = registerSchema.parse(formDataToObject(formData));
    const { user } = await registerUser(input);
    await createSession(user.id);
  } catch (error) {
    return actionStateFromError(error);
  }

  redirect("/dashboard");
}

export async function loginAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const input = loginSchema.parse(formDataToObject(formData));
    const { user } = await authenticateUser(input);
    await createSession(user.id);
  } catch (error) {
    return actionStateFromError(error);
  }

  redirect("/dashboard");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/login");
}
