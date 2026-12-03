import "server-only";

import { toMember } from "@/lib/mappers";
import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/utils/crypto";
import { ConflictError, UnauthorizedError } from "@/lib/utils/errors";
import type { LoginInput, RegisterInput } from "@/lib/validations";
import type { Member } from "@/types/domain";

import { getMemberById } from "./auth.repository";
import { consumeInvitation } from "@/modules/invitations";

export type AuthResult = {
  user: Member;
};

/**
 * Public registration.
 *
 * Security rules:
 * - A new account is always an unprivileged STUDENT by default.
 * - The form cannot choose a role or institution.
 * - The only way to receive FACULTY (or a different institution) is to present
 *   a valid, unused, unexpired invitation token; the role and institution are
 *   then taken from the invitation record.
 * - OWNER is never assignable through this path.
 */
export async function registerUser(input: RegisterInput): Promise<AuthResult> {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });
  if (existing) {
    throw new ConflictError("An account with this email already exists.");
  }

  let institutionId: string | null = null;
  let role: "FACULTY" | "STUDENT" = "STUDENT";

  if (input.invitationToken) {
    const invitation = await consumeInvitation(input.invitationToken, input.email);
    institutionId = invitation.institutionId;
    role = invitation.role;
  }

  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      passwordHash: hashPassword(input.password),
      role,
      institutionId,
    },
  });

  return { user: toMember(user) };
}

export async function authenticateUser(input: LoginInput): Promise<AuthResult> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });

  if (!user || !user.passwordHash || !verifyPassword(input.password, user.passwordHash)) {
    throw new UnauthorizedError("Invalid email or password.");
  }

  if (!user.isActive) {
    throw new UnauthorizedError("This account has been deactivated.");
  }

  return { user: toMember(user) };
}

export { getMemberById };
