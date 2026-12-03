"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requirePermission } from "@/lib/auth/authorization";
import {
  actionStateFromError,
  formDataToObject,
  type ActionState,
} from "@/lib/utils/actions";
import {
  createProjectSchema,
  idParamSchema,
  projectMemberSchema,
  updateProjectSchema,
  uuidSchema,
} from "@/lib/validations";

import {
  addProjectMember,
  createProject,
  deleteProject,
  removeProjectMember,
  updateProject,
} from "./project.service";

function revalidateProjects(): void {
  revalidatePath("/dashboard");
  revalidatePath("/history");
  revalidatePath("/projects");
  revalidatePath("/analytics");
}

export async function createProjectAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await requirePermission("project:create");
    const object = formDataToObject(formData);
    // A multi-select with exactly one choice is a plain string in FormData, which
    // the array schema rejects. Always read `memberIds` as a list.
    object.memberIds = formData
      .getAll("memberIds")
      .filter((value): value is string => typeof value === "string" && value !== "");
    const input = createProjectSchema.parse(object);
    await createProject(input);
    revalidateProjects();
    return { status: "success", message: `Project “${input.name}” created.` };
  } catch (error) {
    return actionStateFromError(error);
  }
}

export async function updateProjectAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await requirePermission("project:update");
    const { id } = idParamSchema.parse({ id: formData.get("id") });
    const object = formDataToObject(formData);
    delete object.id;
    // An empty "Unassigned" option means "remove the leader", not "no change".
    if (formData.get("leaderId") === "") object.leaderId = null;
    const input = updateProjectSchema.parse(object);
    await updateProject(id, input);
    revalidatePath(`/projects/${id}`);
    revalidateProjects();
    return { status: "success", message: "Project updated." };
  } catch (error) {
    return actionStateFromError(error);
  }
}

export async function deleteProjectAction(formData: FormData): Promise<void> {
  await requirePermission("project:delete");
  const { id } = idParamSchema.parse({ id: formData.get("id") });
  await deleteProject(id);
  revalidateProjects();
  redirect("/projects");
}

export async function addProjectMemberAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await requirePermission("project:manage_members");
    const { id } = idParamSchema.parse({ id: formData.get("id") });
    const member = projectMemberSchema.parse({
      memberId: formData.get("memberId"),
      role: formData.get("role"),
    });
    await addProjectMember(id, member);
    revalidatePath(`/projects/${id}`);
    return { status: "success", message: "Member added to the project." };
  } catch (error) {
    return actionStateFromError(error);
  }
}

export async function removeProjectMemberAction(
  formData: FormData
): Promise<void> {
  await requirePermission("project:manage_members");
  const { id } = idParamSchema.parse({ id: formData.get("id") });
  const memberId = uuidSchema.parse(formData.get("memberId"));
  await removeProjectMember(id, memberId);
  revalidatePath(`/projects/${id}`);
  revalidateProjects();
}
