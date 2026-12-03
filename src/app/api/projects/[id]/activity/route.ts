import { requireApiUser } from "@/lib/auth";
import { jsonError, jsonOk } from "@/lib/api/http";
import { idParamSchema } from "@/lib/validations";
import { listProjectActivity } from "@/modules/activity-feed";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(
  _request: Request,
  context: RouteContext
): Promise<Response> {
  try {
    await requireApiUser();
    const { id } = idParamSchema.parse(await context.params);
    return jsonOk(await listProjectActivity(id));
  } catch (error) {
    return jsonError(error);
  }
}
