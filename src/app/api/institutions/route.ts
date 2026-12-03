import { requireApiUser } from "@/lib/auth";
import { jsonError, jsonOk, parseJson } from "@/lib/api/http";
import { createInstitutionSchema } from "@/lib/validations";
import { createInstitution, listInstitutions } from "@/modules/institutions";

export async function GET(): Promise<Response> {
  try {
    await requireApiUser();
    return jsonOk(await listInstitutions());
  } catch (error) {
    return jsonError(error);
  }
}

/**
 * Institutions are created by the one-time bootstrap command, never through a
 * public or session-authenticated endpoint.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    await requireApiUser();
    const input = await parseJson(request, createInstitutionSchema);
    return jsonOk(await createInstitution(input), 201);
  } catch (error) {
    return jsonError(error);
  }
}
