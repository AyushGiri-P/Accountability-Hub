import { requireApiUser } from "@/lib/auth";
import { jsonError, jsonOk } from "@/lib/api/http";
import { idParamSchema } from "@/lib/validations";
import { revokeInvitation } from "@/modules/invitations";

type RouteContext = { params: Promise<{ id: string }> };

export async function DELETE(
  _request: Request,
  context: RouteContext
): Promise<Response> {
  try {
    await requireApiUser();
    const { id } = idParamSchema.parse(await context.params);
    await revokeInvitation(id);
    return jsonOk({ revoked: true });
  } catch (error) {
    return jsonError(error);
  }
}
