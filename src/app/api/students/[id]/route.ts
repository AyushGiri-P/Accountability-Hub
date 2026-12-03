import { requireApiUser } from "@/lib/auth";
import { jsonError, jsonOk, parseJson } from "@/lib/api/http";
import { idParamSchema, updateStudentSchema } from "@/lib/validations";
import { deleteStudent, getStudent, updateStudent } from "@/modules/students";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(
  _request: Request,
  context: RouteContext
): Promise<Response> {
  try {
    await requireApiUser();
    const { id } = idParamSchema.parse(await context.params);
    return jsonOk(await getStudent(id));
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(
  request: Request,
  context: RouteContext
): Promise<Response> {
  try {
    await requireApiUser();
    const { id } = idParamSchema.parse(await context.params);
    const input = await parseJson(request, updateStudentSchema);
    delete (input as { institutionId?: unknown }).institutionId;
    return jsonOk(await updateStudent(id, input));
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: RouteContext
): Promise<Response> {
  try {
    await requireApiUser();
    const { id } = idParamSchema.parse(await context.params);
    await deleteStudent(id);
    return jsonOk({ deleted: true });
  } catch (error) {
    return jsonError(error);
  }
}
