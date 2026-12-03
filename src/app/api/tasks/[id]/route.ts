import { requireApiUser } from "@/lib/auth";
import { jsonError, jsonOk, parseJson } from "@/lib/api/http";
import { idParamSchema, updateTaskSchema } from "@/lib/validations";
import { deleteTask, getTask, updateTask } from "@/modules/tasks";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(
  _request: Request,
  context: RouteContext
): Promise<Response> {
  try {
    await requireApiUser();
    const { id } = idParamSchema.parse(await context.params);
    return jsonOk(await getTask(id));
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
    const input = await parseJson(request, updateTaskSchema);
    return jsonOk(await updateTask(id, input));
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
    await deleteTask(id);
    return jsonOk({ deleted: true });
  } catch (error) {
    return jsonError(error);
  }
}
