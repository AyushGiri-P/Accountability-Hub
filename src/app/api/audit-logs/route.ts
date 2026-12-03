import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { jsonError, jsonOk, parseQuery } from "@/lib/api/http";
import { listAuditLogs } from "@/modules/audit";

const auditQuerySchema = z.object({
  action: z.string().trim().max(120).optional(),
  resourceType: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
});

/** Read-only, OWNER/ADMIN-only audit trail. No mutation endpoints exist. */
export async function GET(request: Request): Promise<Response> {
  try {
    await requireApiUser();
    const query = parseQuery(request, auditQuerySchema);
    return jsonOk(await listAuditLogs(query));
  } catch (error) {
    return jsonError(error);
  }
}
