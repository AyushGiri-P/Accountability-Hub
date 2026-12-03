import "server-only";

import { requireInstitutionAccess, requirePermission } from "@/lib/auth/authorization";
import { toInstitution } from "@/lib/mappers";
import { prisma } from "@/lib/prisma";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/lib/utils/errors";
import { slugify } from "@/lib/utils/strings";
import type {
  CreateInstitutionInput,
  UpdateInstitutionInput,
} from "@/lib/validations";
import type { Institution } from "@/types/domain";

import { recordAudit } from "@/modules/audit";

async function uniqueSlug(name: string, ignoreId?: string): Promise<string> {
  const base = slugify(name) || "institution";
  let candidate = base;
  let counter = 1;

  for (;;) {
    const existing = await prisma.institution.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!existing || existing.id === ignoreId) {
      return candidate;
    }
    counter += 1;
    candidate = `${base}-${counter}`;
  }
}

/** Institutions are isolated: a member only ever sees their own institution. */
export async function listInstitutions(): Promise<Institution[]> {
  const user = await requirePermission("institution:read");
  if (!user.institutionId) return [];

  const institution = await prisma.institution.findUnique({
    where: { id: user.institutionId },
  });
  return institution ? [toInstitution(institution)] : [];
}

export async function getInstitution(id: string): Promise<Institution> {
  await requireInstitutionAccess(id, "institution:read");
  const institution = await prisma.institution.findUnique({ where: { id } });
  if (!institution) {
    throw new NotFoundError("Institution not found.");
  }
  return toInstitution(institution);
}

/**
 * Public institution creation is intentionally disabled.
 *
 * The first institution and OWNER are created by the one-time
 * `npm run db:bootstrap-owner` command. Afterwards institutions are managed in
 * place; creating arbitrary new institutions from a session is not a supported
 * operation.
 */
export async function createInstitution(
  input: CreateInstitutionInput
): Promise<Institution> {
  void input;
  await requirePermission("institution:manage_users");
  throw new ForbiddenError(
    "Institutions can only be created by the one-time bootstrap command."
  );
}

export async function updateInstitution(
  id: string,
  input: UpdateInstitutionInput
): Promise<Institution> {
  const actor = await requireInstitutionAccess(id, "institution:update");

  const institution = await prisma.institution.update({
    where: { id },
    data: {
      name: input.name,
      ...(input.name ? { slug: await uniqueSlug(input.name, id) } : {}),
    },
  });

  await recordAudit({
    actorId: actor.id,
    institutionId: id,
    action: "institution.update",
    resourceType: "Institution",
    resourceId: id,
    metadata: { fields: Object.keys(input) },
  });

  return toInstitution(institution);
}

/**
 * Owner-only ownership transfer. The actor is demoted to ADMIN and the target
 * becomes OWNER in a single transaction, so there is always at least one owner.
 */
export async function transferOwnership(targetUserId: string): Promise<void> {
  const actor = await requirePermission("institution:transfer_ownership");
  if (!actor.institutionId) {
    throw new ForbiddenError("You must belong to an institution.");
  }
  if (targetUserId === actor.id) {
    throw new ValidationError("You already own this institution.");
  }

  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, role: true, institutionId: true, isActive: true, name: true },
  });
  if (!target || target.institutionId !== actor.institutionId) {
    throw new NotFoundError("The selected user was not found.");
  }
  if (!target.isActive) {
    throw new ValidationError("You cannot transfer ownership to a deactivated account.");
  }
  if (target.role === "OWNER") {
    throw new ConflictError("That user already owns this institution.");
  }

  await prisma.$transaction([
    prisma.user.update({ where: { id: target.id }, data: { role: "OWNER" } }),
    prisma.user.update({ where: { id: actor.id }, data: { role: "ADMIN" } }),
  ]);

  await recordAudit({
    actorId: actor.id,
    institutionId: actor.institutionId,
    action: "institution.transfer_ownership",
    resourceType: "User",
    resourceId: target.id,
    metadata: { previousOwnerId: actor.id, newOwnerId: target.id },
  });
}
