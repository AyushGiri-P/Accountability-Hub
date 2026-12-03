"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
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
    const user = await requireUser();
    const input = createStudentSchema.parse(formDataToObject(formData));
    await createStudent({
      ...input,
      institutionId: input.institutionId ?? user.institutionId,
    });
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
    await requireUser();
    const { id } = idParamSchema.parse({ id: formData.get("id") });
    const object = formDataToObject(formData);
    delete object.id;
    const input = updateStudentSchema.parse(object);
    await updateStudent(id, input);
    revalidateStudents();
    return { status: "success", message: "Student updated." };
  } catch (error) {
    return actionStateFromError(error);
  }
}

export async function deleteStudentAction(formData: FormData): Promise<void> {
  await requireUser();
  const { id } = idParamSchema.parse({ id: formData.get("id") });
  await deleteStudent(id);
  revalidateStudents();
}
