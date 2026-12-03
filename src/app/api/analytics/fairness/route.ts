import { requireApiUser } from "@/lib/auth";
import { jsonError, jsonOk } from "@/lib/api/http";
import { getFairnessReports } from "@/modules/analytics";

export async function GET(): Promise<Response> {
  try {
    const user = await requireApiUser();
    return jsonOk(await getFairnessReports(user.institutionId));
  } catch (error) {
    return jsonError(error);
  }
}
