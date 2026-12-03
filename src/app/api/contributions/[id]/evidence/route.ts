import { requireApiUser } from "@/lib/auth";
import { jsonError, jsonOk, parseJson } from "@/lib/api/http";
import { evidenceSchema, idParamSchema } from "@/lib/validations";
import { addEvidence } from "@/modules/contributions";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(
  request: Request,
  context: RouteContext
): Promise<Response> {
  try {
    await requireApiUser();
    const { id } = idParamSchema.parse(await context.params);
    const input = await parseJson(request, evidenceSchema);
    return jsonOk(await addEvidence(id, input), 201);
  } catch (error) {
    return jsonError(error);
  }
}
