import { requireApiUser } from "@/lib/auth";
import { jsonError, jsonOk } from "@/lib/api/http";
import { getDashboardAnalytics } from "@/modules/analytics";

export async function GET(): Promise<Response> {
  try {
    const user = await requireApiUser();
    const analytics = await getDashboardAnalytics(
      user.id,
      user.institutionId
    );
    return jsonOk(analytics);
  } catch (error) {
    return jsonError(error);
  }
}
