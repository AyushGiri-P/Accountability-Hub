import { requireApiUser } from "@/lib/auth";
import { jsonError, jsonOk, parseJson } from "@/lib/api/http";
import { createInvitationSchema } from "@/lib/validations";
import { createInvitation, listInvitations } from "@/modules/invitations";

export async function GET(): Promise<Response> {
  try {
    await requireApiUser();
    return jsonOk(await listInvitations());
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    await requireApiUser();
    const input = await parseJson(request, createInvitationSchema);
    const { invitation, token } = await createInvitation(input);
    return jsonOk({ invitation, token }, 201);
  } catch (error) {
    return jsonError(error);
  }
}
