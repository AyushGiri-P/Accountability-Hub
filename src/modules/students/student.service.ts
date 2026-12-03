import "server-only";

import { toMember } from "@/lib/mappers";
import { prisma } from "@/lib/prisma";
import { NotFoundError } from "@/lib/utils/errors";
import type { CreateStudentInput, UpdateStudentInput } from "@/lib/validations";
import type { Member } from "@/types/domain";

export async function listStudents(institutionId?: string | null): Promise<Member[]> {
  const students = await prisma.user.findMany({
    where: institutionId ? { institutionId } : undefined,
    orderBy: { name: "asc" },
  });
  return students.map(toMember);
}

export async function getStudent(id: string): Promise<Member> {
  const student = await prisma.user.findUnique({ where: { id } });
  if (!student) {
    throw new NotFoundError("Student not found.");
  }
  return toMember(student);
}

export async function createStudent(input: CreateStudentInput): Promise<Member> {
  const student = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      role: input.role,
      institutionId: input.institutionId ?? null,
    },
  });
  return toMember(student);
}

export async function updateStudent(
  id: string,
  input: UpdateStudentInput
): Promise<Member> {
  await getStudent(id);
  const student = await prisma.user.update({
    where: { id },
    data: {
      name: input.name,
      email: input.email,
      role: input.role,
      institutionId: input.institutionId,
    },
  });
  return toMember(student);
}

export async function deleteStudent(id: string): Promise<void> {
  await getStudent(id);
  await prisma.user.delete({ where: { id } });
}
