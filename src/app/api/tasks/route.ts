import { requireApiUser } from "@/lib/auth";
import { jsonError, jsonOk, parseJson, parseQuery } from "@/lib/api/http";
import {
  createTaskSchema,
  listTasksQuerySchema,
} from "@/lib/validations";
import { createTask, listTasks } from "@/modules/tasks";

export async function GET(request: Request): Promise<Response> {
  try {
    const user = await requireApiUser();
    const query = parseQuery(request, listTasksQuerySchema);
    return jsonOk(await listTasks({ ...query, institutionId: user.institutionId }));
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    await requireApiUser();
    const input = await parseJson(request, createTaskSchema);
    return jsonOk(await createTask(input), 201);
  } catch (error) {
    return jsonError(error);
  }
}
