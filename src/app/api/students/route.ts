import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { jsonError, jsonOk, parseJson, parseQuery } from "@/lib/api/http";
import { createStudentSchema, uuidSchema } from "@/lib/validations";
import { createStudent, listStudents } from "@/modules/students";

/**
 * `institutionId` is accepted for backwards compatibility but ignored: the list
 * is always scoped by the authenticated actor's institution and permissions.
 */
const listStudentsQuerySchema = z.object({
  institutionId: uuidSchema.optional(),
});

export async function GET(request: Request): Promise<Response> {
  try {
    await requireApiUser();
    parseQuery(request, listStudentsQuerySchema);
    return jsonOk(await listStudents());
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    await requireApiUser();
    const input = await parseJson(request, createStudentSchema);
    const student = await createStudent(input);
    return jsonOk(student, 201);
  } catch (error) {
    return jsonError(error);
  }
}
