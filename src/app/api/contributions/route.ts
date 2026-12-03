import { requireApiUser } from "@/lib/auth";
import { jsonError, jsonOk, parseJson, parseQuery } from "@/lib/api/http";
import {
  createContributionSchema,
  listContributionsQuerySchema,
} from "@/lib/validations";
import { createContribution, listContributions } from "@/modules/contributions";

export async function GET(request: Request): Promise<Response> {
  try {
    const user = await requireApiUser();
    const query = parseQuery(request, listContributionsQuerySchema);
    return jsonOk(
      await listContributions({ ...query, institutionId: user.institutionId })
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const user = await requireApiUser();
    const input = await parseJson(request, createContributionSchema);
    const contribution = await createContribution({
      ...input,
      memberId: input.memberId ?? user.id,
    });
    return jsonOk(contribution, 201);
  } catch (error) {
    return jsonError(error);
  }
}
