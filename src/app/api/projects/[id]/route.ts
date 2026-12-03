import { requireApiUser } from "@/lib/auth";
import { jsonError, jsonOk, parseJson } from "@/lib/api/http";
import { idParamSchema, updateProjectSchema } from "@/lib/validations";
import { deleteProject, getProject, updateProject } from "@/modules/projects";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(
  _request: Request,
  context: RouteContext
): Promise<Response> {
  try {
    await requireApiUser();
    const { id } = idParamSchema.parse(await context.params);
    return jsonOk(await getProject(id));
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
    const input = await parseJson(request, updateProjectSchema);
    return jsonOk(await updateProject(id, input));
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
    await deleteProject(id);
    return jsonOk({ deleted: true });
  } catch (error) {
    return jsonError(error);
  }
}
