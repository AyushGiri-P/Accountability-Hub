import { requireApiUser } from "@/lib/auth";
import { jsonError, jsonOk } from "@/lib/api/http";
import { idParamSchema } from "@/lib/validations";
import { deleteContribution, getContribution } from "@/modules/contributions";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(
  _request: Request,
  context: RouteContext
): Promise<Response> {
  try {
    await requireApiUser();
    const { id } = idParamSchema.parse(await context.params);
    return jsonOk(await getContribution(id));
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
    await deleteContribution(id);
    return jsonOk({ deleted: true });
  } catch (error) {
    return jsonError(error);
  }
}
