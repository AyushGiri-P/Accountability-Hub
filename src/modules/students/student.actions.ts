"use server";

import { revalidatePath } from "next/cache";

import { requirePermission } from "@/lib/auth/authorization";
import {
  actionStateFromError,
  formDataToObject,
  type ActionState,
} from "@/lib/utils/actions";
import {
  createStudentSchema,
  idParamSchema,
  updateStudentSchema,
} from "@/lib/validations";

import { createStudent, deleteStudent, updateStudent } from "./student.service";

function revalidateStudents(): void {
  revalidatePath("/students");
  revalidatePath("/dashboard");
  revalidatePath("/analytics");
}

export async function createStudentAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await requirePermission("student:create");
    const input = createStudentSchema.parse(formDataToObject(formData));
    await createStudent(input);
    revalidateStudents();
    return { status: "success", message: `${input.name} added.` };
  } catch (error) {
    return actionStateFromError(error);
  }
}

export async function updateStudentAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await requirePermission("student:update");
    const { id } = idParamSchema.parse({ id: formData.get("id") });
    const object = formDataToObject(formData);
    delete object.id;
    delete object.institutionId;
    const input = updateStudentSchema.parse(object);
    await updateStudent(id, input);
    revalidateStudents();
    return { status: "success", message: "Student updated." };
  } catch (error) {
    return actionStateFromError(error);
  }
}

export async function deleteStudentAction(formData: FormData): Promise<void> {
  await requirePermission("student:delete");
  const { id } = idParamSchema.parse({ id: formData.get("id") });
  await deleteStudent(id);
  revalidateStudents();
}
