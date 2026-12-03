import "server-only";

import { createHash, randomBytes } from "node:crypto";

import { requirePermission } from "@/lib/auth/authorization";
import { assignableRoles } from "@/lib/auth/permissions";
import { toInvitation } from "@/lib/mappers";
import { prisma } from "@/lib/prisma";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/lib/utils/errors";
import type { CreateInvitationInput } from "@/lib/validations";
import type { CreatedInvitation, Invitation } from "@/types/domain";

import { recordAudit } from "@/modules/audit";

const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const INVITABLE_ROLES = new Set(["FACULTY", "STUDENT"]);

function hashInvitationToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function assertInvitableRole(role: string): asserts role is "FACULTY" | "STUDENT" {
  if (!INVITABLE_ROLES.has(role)) {
    throw new ValidationError("Only FACULTY and STUDENT accounts can be invited.");
  }
}

/** Create a one-time invitation. The raw token is returned exactly once. */
export async function createInvitation(
  input: CreateInvitationInput
): Promise<CreatedInvitation> {
  const actor = await requirePermission("invitation:create");
  if (!actor.institutionId) {
    throw new ForbiddenError("You must belong to an institution to invite users.");
  }

  assertInvitableRole(input.role);
  if (!assignableRoles(actor.role).includes(input.role)) {
    throw new ForbiddenError("You cannot invite that role.");
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });
  if (existingUser) {
    throw new ConflictError("An account with this email already exists.");
  }

  const token = randomBytes(32).toString("base64url");
  const invitation = await prisma.invitation.create({
    data: {
      email: input.email,
      institutionId: actor.institutionId,
      role: input.role,
      tokenHash: hashInvitationToken(token),
      expiresAt: new Date(Date.now() + INVITATION_TTL_MS),
      createdById: actor.id,
    },
  });

  await recordAudit({
    actorId: actor.id,
    institutionId: actor.institutionId,
    action: "invitation.create",
    resourceType: "Invitation",
    resourceId: invitation.id,
    metadata: { email: input.email, role: input.role },
  });

  return { invitation: toInvitation(invitation), token };
}

/** List invitations for the actor's institution (OWNER/ADMIN only). */
export async function listInvitations(): Promise<Invitation[]> {
  const actor = await requirePermission("invitation:create");
  if (!actor.institutionId) return [];

  const invitations = await prisma.invitation.findMany({
    where: { institutionId: actor.institutionId },
    orderBy: { createdAt: "desc" },
  });
  return invitations.map(toInvitation);
}

/** Revoke an unused invitation. Used invitations are immutable history. */
export async function revokeInvitation(id: string): Promise<void> {
  const actor = await requirePermission("invitation:create");
  const invitation = await prisma.invitation.findUnique({ where: { id } });
  if (!invitation || invitation.institutionId !== actor.institutionId) {
    throw new NotFoundError("Invitation not found.");
  }
  if (invitation.usedAt) {
    throw new ConflictError("This invitation has already been accepted.");
  }

  await prisma.invitation.delete({ where: { id } });
  await recordAudit({
    actorId: actor.id,
    institutionId: actor.institutionId,
    action: "invitation.revoke",
    resourceType: "Invitation",
    resourceId: id,
    metadata: { email: invitation.email, role: invitation.role },
  });
}

/**
 * Validate and atomically consume an invitation during registration.
 *
 * No authenticated actor exists yet; the token is the bearer credential. Email
 * matching, expiry and single-use enforcement happen server-side.
 */
export async function consumeInvitation(
  token: string,
  email: string
): Promise<{ invitationId: string; institutionId: string; role: "FACULTY" | "STUDENT" }> {
  const tokenHash = hashInvitationToken(token);
  const invitation = await prisma.invitation.findUnique({ where: { tokenHash } });

  if (
    !invitation ||
    invitation.usedAt !== null ||
    invitation.expiresAt.getTime() <= Date.now() ||
    invitation.email.toLowerCase() !== email.toLowerCase()
  ) {
    throw new ValidationError("This invitation is invalid, expired or already used.");
  }

  assertInvitableRole(invitation.role);

  const consumed = await prisma.invitation.updateMany({
    where: { id: invitation.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  if (consumed.count !== 1) {
    throw new ValidationError("This invitation is invalid, expired or already used.");
  }

  return {
    invitationId: invitation.id,
    institutionId: invitation.institutionId,
    role: invitation.role,
  };
}
