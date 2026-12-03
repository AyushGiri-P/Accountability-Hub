"use server";

import { revalidatePath } from "next/cache";

import {
  actionStateFromError,
  formDataToObject,
  type ActionState,
} from "@/lib/utils/actions";
import {
  createInvitationSchema,
  idParamSchema,
} from "@/lib/validations";

import { createInvitation, revokeInvitation } from "./invitation.service";

export async function createInvitationAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const input = createInvitationSchema.parse(formDataToObject(formData));
    const { invitation, token } = await createInvitation(input);
    revalidatePath("/students");
    return {
      status: "success",
      message: `Invitation created for ${invitation.email}. One-time token: ${token}`,
    };
  } catch (error) {
    return actionStateFromError(error);
  }
}

export async function revokeInvitationAction(formData: FormData): Promise<void> {
  const { id } = idParamSchema.parse({ id: formData.get("id") });
  await revokeInvitation(id);
  revalidatePath("/students");
}
