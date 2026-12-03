import "server-only";

import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";

/**
 * Shared database utilities.
 *
 * This module deliberately does **not** create a second Prisma client — it wraps
 * the single shared instance from `src/lib/prisma.ts`. Domain queries belong in
 * the feature services under `src/modules`; only cross-cutting concerns
 * (connectivity, transactions, error classification) live here.
 */

export type DatabaseHealth =
  | { ok: true }
  | { ok: false; error: string };

/** Run a trivial query to prove the SQLite file is reachable and readable. */
export async function checkDatabaseHealth(): Promise<DatabaseHealth> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/** Convenience boolean wrapper around {@link checkDatabaseHealth}. */
export async function isDatabaseReachable(): Promise<boolean> {
  return (await checkDatabaseHealth()).ok;
}

/** Open the connection eagerly (useful for scripts and startup checks). */
export async function connectDatabase(): Promise<void> {
  await prisma.$connect();
}

/** Close the connection (useful for scripts that must exit cleanly). */
export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
}

/**
 * Run a set of writes in a single transaction. SQLite serialises writes, so
 * keeping multi-step mutations atomic both preserves consistency and avoids
 * interleaving with other requests.
 */
export function withTransaction<T>(
  fn: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  return prisma.$transaction(fn);
}

/** True when the error is a Prisma error the application understands. */
export function isPrismaKnownError(
  error: unknown
): error is Prisma.PrismaClientKnownRequestError {
  return error instanceof Prisma.PrismaClientKnownRequestError;
}

/** `P2002` — a unique constraint (e.g. an email or slug) was violated. */
export function isUniqueConstraintError(error: unknown): boolean {
  return isPrismaKnownError(error) && error.code === "P2002";
}

/** `P2003` — a foreign-key constraint was violated. */
export function isForeignKeyError(error: unknown): boolean {
  return isPrismaKnownError(error) && error.code === "P2003";
}

/** `P2025` — the record required by an operation was not found. */
export function isRecordNotFoundError(error: unknown): boolean {
  return isPrismaKnownError(error) && error.code === "P2025";
}
