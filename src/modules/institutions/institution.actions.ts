"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import {
  actionStateFromError,
  formDataToObject,
  type ActionState,
} from "@/lib/utils/actions";
import { updateInstitutionSchema, uuidSchema } from "@/lib/validations";

import { transferOwnership, updateInstitution } from "./institution.service";

export async function updateInstitutionAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const user = await requireUser();
    if (!user.institutionId) {
      return { status: "error", message: "You do not belong to an institution." };
    }
    const input = updateInstitutionSchema.parse(formDataToObject(formData));
    await updateInstitution(user.institutionId, input);
    revalidatePath("/students");
    revalidatePath("/dashboard");
    return { status: "success", message: "Institution updated." };
  } catch (error) {
    return actionStateFromError(error);
  }
}

/** OWNER-only. The service demotes the current owner to ADMIN atomically. */
export async function transferOwnershipAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await requireUser();
    const targetUserId = uuidSchema.parse(formData.get("targetUserId"));
    await transferOwnership(targetUserId);
    revalidatePath("/students");
    revalidatePath("/dashboard");
    return { status: "success", message: "Institution ownership transferred." };
  } catch (error) {
    return actionStateFromError(error);
  }
}
