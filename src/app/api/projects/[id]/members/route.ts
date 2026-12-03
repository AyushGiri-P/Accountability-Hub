import { requireApiUser } from "@/lib/auth";
import { jsonError, jsonOk, parseJson } from "@/lib/api/http";
import { idParamSchema, projectMemberSchema } from "@/lib/validations";
import { addProjectMember, removeProjectMember } from "@/modules/projects";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(
  request: Request,
  context: RouteContext
): Promise<Response> {
  try {
    await requireApiUser();
    const { id } = idParamSchema.parse(await context.params);
    const input = await parseJson(request, projectMemberSchema);
    return jsonOk(await addProjectMember(id, input), 201);
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(
  request: Request,
  context: RouteContext
): Promise<Response> {
  try {
    await requireApiUser();
    const { id } = idParamSchema.parse(await context.params);
    const memberId = new URL(request.url).searchParams.get("memberId");
    const { memberId: parsed } = projectMemberSchema
      .pick({ memberId: true })
      .parse({ memberId });
    return jsonOk(await removeProjectMember(id, parsed));
  } catch (error) {
    return jsonError(error);
  }
}
