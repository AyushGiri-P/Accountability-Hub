import "server-only";

import { toMember } from "@/lib/mappers";
import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/utils/crypto";
import { ConflictError, UnauthorizedError } from "@/lib/utils/errors";
import { slugify } from "@/lib/utils/strings";
import type { LoginInput, RegisterInput } from "@/lib/validations";
import type { Member } from "@/types/domain";

async function institutionSlug(name: string): Promise<string> {
  const base = slugify(name) || "institution";
  let candidate = base;
  let counter = 1;
  for (;;) {
    const existing = await prisma.institution.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
    counter += 1;
    candidate = `${base}-${counter}`;
  }
}

export type AuthResult = {
  user: Member;
};

export async function registerUser(input: RegisterInput): Promise<AuthResult> {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });
  if (existing) {
    throw new ConflictError("An account with this email already exists.");
  }

  let institutionId: string | null = null;
  let role: "Owner" | "Admin" | "Member" = "Member";

  if (input.institutionName && input.institutionName.trim().length > 0) {
    const institution = await prisma.institution.create({
      data: {
        name: input.institutionName.trim(),
        slug: await institutionSlug(input.institutionName),
      },
    });
    institutionId = institution.id;
    role = "Owner";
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

  return { user: toMember(user) };
}

export async function getMemberById(id: string): Promise<Member | null> {
  const user = await prisma.user.findUnique({ where: { id } });
  return user ? toMember(user) : null;
}
