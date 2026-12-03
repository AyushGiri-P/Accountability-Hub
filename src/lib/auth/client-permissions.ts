/**
 * Client-side permission helpers.
 *
 * These mirror the server matrix for UI visibility only. They are intentionally
 * pure and never make trust decisions: every mutation is re-checked on the
 * server by `src/lib/auth/authorization.ts`.
 */

import {
  can,
  hasPermission,
  isInstitutionManager,
  isProjectManagerRole,
  type InstitutionRole,
  type Permission,
} from "./permissions";

export function canInClient(
  role: string | null | undefined,
  permission: Permission
): boolean {
  return can(role, permission);
}

export function canAny(
  role: string | null | undefined,
  permissions: readonly Permission[]
): boolean {
  return permissions.some((permission) => hasPermission(role, permission));
}

export function isManagerRole(role: string | null | undefined): boolean {
  return isInstitutionManager(role);
}

export function isProjectManager(role: string | null | undefined): boolean {
  return isProjectManagerRole(role);
}

export type { InstitutionRole, Permission };
