/**
 * Central permission matrix (pure, client-safe).
 *
 * This file contains no database or session code so it can be imported from
 * both server modules and client components. The server remains the authority:
 * `src/lib/auth/authorization.ts` re-checks every permission against the
 * database before a mutation runs.
 */

import {
  INSTITUTION_ROLES,
  PROJECT_MEMBER_ROLES,
  type InstitutionRoleValue,
  type ProjectMemberRoleValue,
} from "@/types/enums";

export const PERMISSIONS = [
  "institution:read",
  "institution:update",
  "institution:manage_users",
  "institution:transfer_ownership",
  "student:create",
  "student:read",
  "student:update",
  "student:delete",
  "project:create",
  "project:read",
  "project:update",
  "project:delete",
  "project:manage_members",
  "task:create",
  "task:read",
  "task:update",
  "task:delete",
  "task:assign",
  "task:update_own_status",
  "contribution:create",
  "contribution:read",
  "contribution:review",
  "analytics:institution",
  "analytics:project",
  "analytics:own",
  "invitation:create",
  "audit:read",
] as const;

export type Permission = (typeof PERMISSIONS)[number];
export type InstitutionRole = InstitutionRoleValue;
export type ProjectRole = ProjectMemberRoleValue;

/**
 * What each institution-level role may do before resource-level scoping.
 *
 * Project-level checks in `authorization.ts` narrow FACULTY and STUDENT
 * permissions to the projects they own, lead, manage or belong to. A project
 * leader is never granted institution-wide rights by this matrix.
 */
export const ROLE_PERMISSIONS: Record<InstitutionRole, readonly Permission[]> = {
  OWNER: PERMISSIONS,
  ADMIN: PERMISSIONS.filter(
    (permission) => permission !== "institution:transfer_ownership"
  ),
  FACULTY: [
    "institution:read",
    "student:read",
    "project:create",
    "project:read",
    "project:update",
    "project:delete",
    "project:manage_members",
    "task:create",
    "task:read",
    "task:update",
    "task:delete",
    "task:assign",
    "task:update_own_status",
    "contribution:create",
    "contribution:read",
    "contribution:review",
    "analytics:project",
    "analytics:own",
  ],
  STUDENT: [
    "institution:read",
    "student:read",
    "project:read",
    "task:read",
    "task:update_own_status",
    "contribution:create",
    "contribution:read",
    "analytics:own",
  ],
};

export const ALL_INSTITUTION_ROLES: readonly InstitutionRole[] = INSTITUTION_ROLES;
export const ALL_PROJECT_ROLES: readonly ProjectRole[] = PROJECT_MEMBER_ROLES;

/** Project membership roles that can manage a project they belong to. */
export const PROJECT_MANAGER_ROLES: readonly ProjectRole[] = [
  "PROJECT_LEAD",
  "FACULTY",
];

export function isInstitutionRole(value: unknown): value is InstitutionRole {
  return (
    typeof value === "string" &&
    (INSTITUTION_ROLES as readonly string[]).includes(value)
  );
}

export function isProjectRole(value: unknown): value is ProjectRole {
  return (
    typeof value === "string" &&
    (PROJECT_MEMBER_ROLES as readonly string[]).includes(value)
  );
}

export function hasPermission(
  role: string | null | undefined,
  permission: Permission
): boolean {
  if (!isInstitutionRole(role)) return false;
  return ROLE_PERMISSIONS[role].includes(permission);
}

/** OWNER and ADMIN see and manage every project in their institution. */
export function isInstitutionManager(
  role: string | null | undefined
): role is "OWNER" | "ADMIN" {
  return role === "OWNER" || role === "ADMIN";
}

/** Institution roles allowed to hold ownership-level authority. */
export function isOwnerRole(role: string | null | undefined): role is "OWNER" {
  return role === "OWNER";
}

/**
 * Whether `actorRole` may assign/modify `targetRole`.
 *
 * - OWNER may manage ADMIN, FACULTY and STUDENT.
 * - ADMIN may manage FACULTY and STUDENT.
 * - FACULTY and STUDENT may not manage institution roles at all.
 * - No role may be granted OWNER through this path (ownership transfer has its
 *   own dedicated, owner-only flow).
 */
export function canManageInstitutionRole(
  actorRole: string | null | undefined,
  targetRole: string | null | undefined
): boolean {
  if (!isInstitutionRole(actorRole) || !isInstitutionRole(targetRole)) {
    return false;
  }
  if (targetRole === "OWNER") return false;
  if (actorRole === "OWNER") return true;
  if (actorRole === "ADMIN") {
    return targetRole === "FACULTY" || targetRole === "STUDENT";
  }
  return false;
}

/** Roles an actor may create/invite. OWNER accounts are bootstrap-only. */
export function assignableRoles(
  actorRole: string | null | undefined
): readonly InstitutionRole[] {
  if (actorRole === "OWNER") return ["ADMIN", "FACULTY", "STUDENT"];
  if (actorRole === "ADMIN") return ["FACULTY", "STUDENT"];
  return [];
}

/** Whether a project membership role grants management of that project. */
export function isProjectManagerRole(
  role: string | null | undefined
): role is "PROJECT_LEAD" | "FACULTY" {
  return role === "PROJECT_LEAD" || role === "FACULTY";
}

/**
 * A concise, UI-friendly permission check for a serializable role string.
 * Never use this as the only protection for a mutation.
 */
export function can(role: string | null | undefined, permission: Permission): boolean {
  return hasPermission(role, permission);
}
