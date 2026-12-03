import { requireApiUser } from "@/lib/auth";
import { jsonError, jsonOk, parseJson } from "@/lib/api/http";
import { idParamSchema, reviewContributionSchema } from "@/lib/validations";
import { reviewContribution } from "@/modules/contributions";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(
  request: Request,
  context: RouteContext
): Promise<Response> {
  try {
    const user = await requireApiUser();
    const { id } = idParamSchema.parse(await context.params);
    const input = await parseJson(request, reviewContributionSchema);
    return jsonOk(
      await reviewContribution(id, {
        ...input,
        reviewedBy: input.reviewedBy ?? user.id,
      })
    );
  } catch (error) {
    return jsonError(error);
  }
}
