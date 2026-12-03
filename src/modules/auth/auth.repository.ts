import "server-only";

import { toMember } from "@/lib/mappers";
import { prisma } from "@/lib/prisma";
import type { Member } from "@/types/domain";

/**
 * Low-level auth reads.
 *
 * Kept separate from `auth.service.ts` so the session layer does not import the
 * registration service (which imports authorization/invitations). That would
 * create a server-side import cycle.
 */
export async function getMemberById(id: string): Promise<Member | null> {
  const user = await prisma.user.findUnique({ where: { id } });
  return user ? toMember(user) : null;
}
