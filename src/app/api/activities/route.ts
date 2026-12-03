import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { requirePermission } from "@/lib/auth/authorization";
import { jsonError, jsonOk, parseJson, parseQuery } from "@/lib/api/http";
import { createActivitySchema, providerSchema } from "@/lib/validations";
import { listActivities, recordActivity } from "@/modules/activities";

const listActivitiesQuerySchema = z.object({
  provider: providerSchema.optional(),
});

export async function GET(request: Request): Promise<Response> {
  try {
    const user = await requireApiUser();
    const query = parseQuery(request, listActivitiesQuerySchema);
    const activities = await listActivities({
      institutionId: user.institutionId,
      provider: query.provider,
    });
    return jsonOk(activities);
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    // Activity records are institution-wide, so only institution managers may
    // ingest them. The institution is always the actor's own.
    const actor = await requirePermission("institution:update");
    const input = await parseJson(request, createActivitySchema);
    const activity = await recordActivity(actor.institutionId, {
      ...input,
      source: input.provider,
      externalId:
        input.externalId ?? `${input.provider}:${input.occurredAt}:${input.title}`,
    });
    return jsonOk(activity, 201);
  } catch (error) {
    return jsonError(error);
  }
}
