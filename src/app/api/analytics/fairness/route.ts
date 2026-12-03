import { requireApiUser } from "@/lib/auth";
import { jsonError, jsonOk } from "@/lib/api/http";
import { getFairnessReportsForCurrentUser } from "@/modules/analytics";

export async function GET(): Promise<Response> {
  try {
    await requireApiUser();
    return jsonOk(await getFairnessReportsForCurrentUser());
  } catch (error) {
    return jsonError(error);
  }
}
