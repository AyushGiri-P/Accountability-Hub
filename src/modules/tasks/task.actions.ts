"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requirePermission } from "@/lib/auth/authorization";
import {
  actionStateFromError,
  formDataToObject,
  type ActionState,
} from "@/lib/utils/actions";
import {
  createTaskSchema,
  idParamSchema,
  taskStatusSchema,
  updateTaskSchema,
  uuidSchema,
} from "@/lib/validations";

import {
  createTask,
  deleteTask,
  updateTask,
  updateTaskStatus,
} from "./task.service";

function revalidateTasks(projectId?: string): void {
  revalidatePath("/dashboard");
  revalidatePath("/history");
  revalidatePath("/tasks");
  revalidatePath("/analytics");
  if (projectId) revalidatePath(`/projects/${projectId}`);
}

const statusInputSchema = z.object({
  id: uuidSchema,
  status: taskStatusSchema,
});

export async function createTaskAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await requirePermission("task:create");
    const input = createTaskSchema.parse(formDataToObject(formData));
    await createTask(input);
    revalidateTasks(input.projectId);
    return { status: "success", message: `Task “${input.title}” created.` };
  } catch (error) {
    return actionStateFromError(error);
  }
}

export async function updateTaskAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await requirePermission("task:update");
    const { id } = idParamSchema.parse({ id: formData.get("id") });
    const object = formDataToObject(formData);
    delete object.id;
    delete object.projectId;
    // `formDataToObject` drops empty values, which would make "Unassigned" and
    // a cleared due date silently do nothing. A submitted-but-empty field means
    // "clear it".
    if (formData.get("assignedTo") === "") object.assignedTo = null;
    if (formData.get("dueDate") === "") object.dueDate = null;
    const input = updateTaskSchema.parse(object);
    const task = await updateTask(id, input);
    revalidateTasks(task.projectId);
    return { status: "success", message: "Task updated." };
  } catch (error) {
    return actionStateFromError(error);
  }
}

export async function updateTaskStatusAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const input = statusInputSchema.parse({
      id: formData.get("id"),
      status: formData.get("status"),
    });
    const task = await updateTaskStatus(input.id, input.status);
    revalidateTasks(task.projectId);
    return { status: "success", message: `Task moved to “${input.status}”.` };
  } catch (error) {
    return actionStateFromError(error);
  }
}

/**
 * FormData-only status update, used by small inline `<form action={...}>`
 * controls that submit without a previous state.
 */
export async function setTaskStatusAction(formData: FormData): Promise<void> {
  const input = statusInputSchema.parse({
    id: formData.get("id"),
    status: formData.get("status"),
  });
  const task = await updateTaskStatus(input.id, input.status);
  revalidateTasks(task.projectId);
}

export async function deleteTaskAction(formData: FormData): Promise<void> {
  await requirePermission("task:delete");
  const { id } = idParamSchema.parse({ id: formData.get("id") });
  await deleteTask(id);
  revalidateTasks();
  // The deleted task's project is not known here; refresh every project page.
  revalidatePath("/projects/[id]", "page");
}
