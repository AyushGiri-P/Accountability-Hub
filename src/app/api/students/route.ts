import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { jsonError, jsonOk, parseJson, parseQuery } from "@/lib/api/http";
import { createStudentSchema, uuidSchema } from "@/lib/validations";
import { createStudent, listStudents } from "@/modules/students";

const listStudentsQuerySchema = z.object({
  institutionId: uuidSchema.optional(),
});

export async function GET(request: Request): Promise<Response> {
  try {
    await requireApiUser();
    const query = parseQuery(request, listStudentsQuerySchema);
    return jsonOk(await listStudents(query.institutionId ?? null));
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const user = await requireApiUser();
    const input = await parseJson(request, createStudentSchema);
    const student = await createStudent({
      ...input,
      institutionId: input.institutionId ?? user.institutionId,
    });
    return jsonOk(student, 201);
  } catch (error) {
    return jsonError(error);
  }
}
