import "server-only";

import { Prisma } from "@prisma/client";

import { requirePermission } from "@/lib/auth/authorization";
import { toActivityRecord, toPrismaProvider } from "@/lib/mappers";
import { prisma } from "@/lib/prisma";
import type { RawActivityInput } from "@/intelligence";
import { normalizeActivity } from "@/intelligence";
import type { ActivityRecord, IntegrationProvider } from "@/types";
import { ForbiddenError } from "@/lib/utils/errors";

export type ActivityFilters = {
  institutionId?: string | null;
  provider?: IntegrationProvider;
};

export async function listActivities(
  filters: ActivityFilters = {}
): Promise<ActivityRecord[]> {
  const actor = await requirePermission("institution:read");
  const records = await prisma.activityRecord.findMany({
    where: {
      institutionId: actor.institutionId ?? "no-institution",
      provider: filters.provider
        ? toPrismaProvider(filters.provider)
        : undefined,
    },
    orderBy: { occurredAt: "desc" },
    take: 200,
  });
  return records.map(toActivityRecord);
}

/**
 * Persist a single provider activity, normalising it first so the stored
 * `normalized` column is integration-independent.
 */
export async function recordActivity(
  institutionId: string | null,
  raw: RawActivityInput & { provider: IntegrationProvider }
): Promise<ActivityRecord> {
  const actor = await requirePermission("institution:update");
  if (!actor.institutionId) {
    throw new ForbiddenError("You must belong to an institution.");
  }
  void institutionId;

  const normalized = normalizeActivity(raw);
  const provider = toPrismaProvider(raw.provider);

  const data = {
    type: raw.type,
    title: raw.title,
    url: raw.url ?? null,
    authorLogin: raw.authorLogin ?? null,
    occurredAt: new Date(raw.occurredAt),
    normalized: normalized as unknown as Prisma.InputJsonObject,
    raw: raw as unknown as Prisma.InputJsonObject,
  };

  const record = await prisma.activityRecord.upsert({
    where: { provider_externalId: { provider, externalId: raw.externalId } },
    update: data,
    create: {
      institutionId: actor.institutionId,
      provider,
      externalId: raw.externalId,
      ...data,
    },
  });

  return toActivityRecord(record);
}

/**
 * Persist a batch of already-fetched provider activity (typically returned by
 * an {@link import("@/integrations").IntegrationClient}).
 */
export async function ingestActivities(
  institutionId: string | null,
  provider: IntegrationProvider,
  activities: Omit<RawActivityInput, "source">[]
): Promise<number> {
  let stored = 0;
  for (const activity of activities) {
    await recordActivity(institutionId, { ...activity, source: provider, provider });
    stored += 1;
  }
  return stored;
}
