import "server-only";

import { PrismaClient } from "@prisma/client";

import { env } from "@/lib/utils/env";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Reusable Prisma client for the local SQLite database.
 *
 * In development Next.js clears the module cache on every hot reload, which
 * would create a new client each time. Caching the instance on the global
 * object keeps a single client alive across reloads.
 *
 * This module is server-only: never import it from a Client Component.
 */
export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export { Prisma } from "@prisma/client";
