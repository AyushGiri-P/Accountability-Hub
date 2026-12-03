import "server-only";

import type { Prisma } from "@prisma/client";

import { requirePermission } from "@/lib/auth/authorization";
import { toAuditLogEntry } from "@/lib/mappers";
import { prisma } from "@/lib/prisma";
import type { AuditLogEntry } from "@/types/domain";

export type AuditInput = {
  actorId: string | null;
  institutionId: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  metadata?: Record<string, unknown> | null;
};

/**
 * Append-only audit trail. Audit failures are logged but never block the
 * business operation, mirroring a best-effort security log.
 */
export async function recordAudit(input: AuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: input.actorId,
        institutionId: input.institutionId,
        action: input.action,
        resourceType: input.resourceType,
        resourceId: input.resourceId ?? null,
        metadata: (input.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });
  } catch (error) {
    console.error("[audit] failed to record entry:", error);
  }
}

/**
 * Read audit entries for the actor's institution.
 *
 * Requires the `audit:read` permission (OWNER/ADMIN). There is deliberately no
 * create/update/delete API: logs are append-only and can only be written by
 * trusted server services.
 */
export async function listAuditLogs(options: {
  action?: string;
  resourceType?: string;
  limit?: number;
} = {}): Promise<AuditLogEntry[]> {
  const user = await requirePermission("audit:read");
  if (!user.institutionId) return [];

  const logs = await prisma.auditLog.findMany({
    where: {
      institutionId: user.institutionId,
      action: options.action,
      resourceType: options.resourceType,
    },
    orderBy: { createdAt: "desc" },
    take: Math.min(Math.max(options.limit ?? 100, 1), 500),
  });
  return logs.map(toAuditLogEntry);
}
