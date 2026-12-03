import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { jsonError, jsonOk, parseQuery } from "@/lib/api/http";
import { listMyHistory, listRecentActivity } from "@/modules/activity-feed";

const historyQuerySchema = z.object({
  // `recent`: what is happening in the projects you can see (default 3).
  // `mine`: your own actions across every project.
  scope: z.enum(["recent", "mine"]).default("mine"),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

export async function GET(request: Request): Promise<Response> {
  try {
    await requireApiUser();
    const query = parseQuery(request, historyQuerySchema);

    if (query.scope === "recent") {
      return jsonOk(await listRecentActivity(query.limit ?? 3));
    }
    const { entries, hasMore } = await listMyHistory({ limit: query.limit });
    return jsonOk({ entries, hasMore });
  } catch (error) {
    return jsonError(error);
  }
}
