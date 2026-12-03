import { requireApiUser } from "@/lib/auth";
import { jsonError, jsonOk, parseJson } from "@/lib/api/http";
import { idParamSchema, updateTaskSchema } from "@/lib/validations";
import {
  deleteTask,
  getTask,
  updateTask,
  updateTaskStatus,
} from "@/modules/tasks";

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

    const changedFields = Object.entries(input).filter(
      ([, value]) => value !== undefined
    );

    // Students may only move the status of a task assigned to them. The service
    // re-verifies ownership; sending any other field is rejected.
    if (changedFields.length === 1 && changedFields[0][0] === "status") {
      return jsonOk(await updateTaskStatus(id, input.status!));
    }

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
