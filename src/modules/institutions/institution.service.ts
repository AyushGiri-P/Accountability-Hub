import "server-only";

import { toInstitution } from "@/lib/mappers";
import { prisma } from "@/lib/prisma";
import { NotFoundError } from "@/lib/utils/errors";
import { slugify } from "@/lib/utils/strings";
import type {
  CreateInstitutionInput,
  UpdateInstitutionInput,
} from "@/lib/validations";
import type { Institution } from "@/types/domain";

async function uniqueSlug(name: string, ignoreId?: string): Promise<string> {
  const base = slugify(name) || "institution";
  let candidate = base;
  let counter = 1;

  // Find a free slug, tolerating the record's own slug when updating.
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

export async function listInstitutions(): Promise<Institution[]> {
  const institutions = await prisma.institution.findMany({
    orderBy: { name: "asc" },
  });
  return institutions.map(toInstitution);
}

export async function getInstitution(id: string): Promise<Institution> {
  const institution = await prisma.institution.findUnique({ where: { id } });
  if (!institution) {
    throw new NotFoundError("Institution not found.");
  }
  return toInstitution(institution);
}

export async function createInstitution(
  input: CreateInstitutionInput
): Promise<Institution> {
  const slot = await uniqueSlug(input.name);
  const institution = await prisma.institution.create({
    data: { name: input.name, slug: slot },
  });
  return toInstitution(institution);
}

export async function updateInstitution(
  id: string,
  input: UpdateInstitutionInput
): Promise<Institution> {
  await getInstitution(id);
  const institution = await prisma.institution.update({
    where: { id },
    data: {
      name: input.name,
      ...(input.name ? { slug: await uniqueSlug(input.name, id) } : {}),
    },
  });
  return toInstitution(institution);
}
