"use server";

import { revalidatePath } from "next/cache";

import { requirePermission } from "@/lib/auth/authorization";
import {
  actionStateFromError,
  formDataToObject,
  type ActionState,
} from "@/lib/utils/actions";
import {
  createContributionSchema,
  evidenceSchema,
  idParamSchema,
  reviewContributionSchema,
} from "@/lib/validations";

import {
  addEvidence,
  createContribution,
  reviewContribution,
} from "./contribution.service";

export async function createContributionAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const user = await requirePermission("contribution:create");
    const object = formDataToObject(formData);
    const evidenceUrl =
      typeof object.evidenceUrl === "string" ? object.evidenceUrl : undefined;

    const input = createContributionSchema.parse({
      taskId: object.taskId,
      // Always the signed-in user. A client-supplied memberId is ignored.
      memberId: user.id,
      description: object.description,
      evidence: evidenceUrl ? [{ type: "Link", url: evidenceUrl }] : [],
    });

    const contribution = await createContribution(input);
    revalidatePath("/dashboard");
    revalidatePath("/history");
    revalidatePath("/contributions");
    revalidatePath("/analytics");
    revalidatePath(`/projects/${contribution.projectId}`);
    return { status: "success", message: "Contribution submitted for review." };
  } catch (error) {
    return actionStateFromError(error);
  }
}

export async function addEvidenceAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await requirePermission("contribution:create");
    const { id } = idParamSchema.parse({ id: formData.get("id") });
    const input = evidenceSchema.parse({
      type: formData.get("type") ?? undefined,
      url: formData.get("url") || undefined,
      description: formData.get("description") || undefined,
    });
    await addEvidence(id, input);
    revalidatePath("/contributions");
    revalidatePath("/dashboard");
    revalidatePath("/history");
    return { status: "success", message: "Evidence attached." };
  } catch (error) {
    return actionStateFromError(error);
  }
}

export async function reviewContributionAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await requirePermission("contribution:review");
    const { id } = idParamSchema.parse({ id: formData.get("id") });
    const input = reviewContributionSchema.parse({
      reviewStatus: formData.get("reviewStatus"),
    });
    const reviewed = await reviewContribution(id, input);
    revalidatePath("/contributions");
    revalidatePath("/analytics");
    revalidatePath("/dashboard");
    revalidatePath("/history");
    revalidatePath(`/projects/${reviewed.projectId}`);
    return {
      status: "success",
      message: `Contribution marked “${input.reviewStatus}”.`,
    };
  } catch (error) {
    return actionStateFromError(error);
  }
}
