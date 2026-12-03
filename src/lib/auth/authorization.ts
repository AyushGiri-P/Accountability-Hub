import "server-only";

import type {
  Project as PrismaProject,
  ProjectMember as PrismaProjectMember,
} from "@prisma/client";

import { prisma } from "@/lib/prisma";
import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "@/lib/utils/errors";
import type { Member, ProjectMemberRole } from "@/types/domain";

import {
  hasPermission,
  isInstitutionManager,
  isProjectManagerRole,
  ROLE_PERMISSIONS,
  type InstitutionRole,
  type Permission,
} from "./permissions";
import { getCurrentUser } from "./session";

/**
 * Server-side authorization helpers.
 *
 * Every helper resolves the actor from the signed session cookie, re-reads the
 * actor's current role from the database and checks the requested permission.
 * Role, institutionId and ownership are never read from request bodies.
 */

export type ProjectRecord = PrismaProject & {
  members: PrismaProjectMember[];
};

export type ProjectAccess = {
  user: Member;
  project: ProjectRecord;
  membership: ProjectMemberRole | null;
  canManage: boolean;
};

export type TaskAccess = {
  user: Member;
  task: {
    id: string;
    projectId: string;
    assignments: { userId: string }[];
  };
  project: ProjectRecord;
  membership: ProjectMemberRole | null;
  canManage: boolean;
};

/** Resolve the authenticated, active member or throw 401. */
export async function getActor(): Promise<Member> {
  const user = await getCurrentUser();
  if (!user) {
    throw new UnauthorizedError();
  }
  if (!user.isActive) {
    throw new ForbiddenError("This account has been deactivated.");
  }
  return user;
}

/** Require one of the given institution-level roles. */
export async function requireRole(...roles: InstitutionRole[]): Promise<Member> {
  const user = await getActor();
  if (!roles.includes(user.role)) {
    throw new ForbiddenError();
  }
  return user;
}

/** Require a permission granted by the actor's institution role. */
export async function requirePermission(permission: Permission): Promise<Member> {
  const user = await getActor();
  if (!hasPermission(user.role, permission)) {
    throw new ForbiddenError();
  }
  return user;
}

/** Role-level permission check without throwing. */
export async function actorCan(permission: Permission): Promise<boolean> {
  const user = await getCurrentUser();
  return Boolean(user?.isActive && hasPermission(user.role, permission));
}

/**
 * Require the actor to belong to the institution (and hold the permission).
 * Cross-institution resources are reported as 404 so existence is not leaked.
 */
export async function requireInstitutionAccess(
  institutionId: string,
  permission: Permission
): Promise<Member> {
  const user = await requirePermission(permission);
  if (!user.institutionId || user.institutionId !== institutionId) {
    throw new NotFoundError("The requested record was not found.");
  }
  return user;
}

async function loadProject(projectId: string): Promise<ProjectRecord | null> {
  return prisma.project.findUnique({
    where: { id: projectId },
    include: { members: true },
  });
}

function membershipFor(
  project: ProjectRecord,
  userId: string
): ProjectMemberRole | null {
  return (project.members.find((member) => member.userId === userId)?.role ??
    null) as ProjectMemberRole | null;
}

/**
 * Faculty can read any project they belong to, and manage projects they
 * created, lead or supervise through a FACULTY / PROJECT_LEAD membership.
 */
function facultyProjectAllowed(
  project: ProjectRecord,
  user: Member,
  permission: Permission
): boolean {
  const membership = membershipFor(project, user.id);
  const isOwnerOrLeader = project.createdById === user.id || project.leaderId === user.id;

  if (permission === "project:read" || permission === "task:read") {
    return isOwnerOrLeader || membership !== null;
  }
  return isOwnerOrLeader || isProjectManagerRole(membership);
}

function assertProjectInstitution(project: ProjectRecord, user: Member): void {
  if (!user.institutionId || project.institutionId !== user.institutionId) {
    throw new NotFoundError("Project not found.");
  }
}

/**
 * Verify the actor may perform `permission` on the project.
 * Throws 401 (no session), 403 (permission denied) or 404 (outside institution).
 */
export async function requireProjectAccess(
  projectId: string,
  permission: Permission
): Promise<ProjectAccess> {
  const user = await requirePermission(permission);
  const project = await loadProject(projectId);
  if (!project) {
    throw new NotFoundError("Project not found.");
  }
  assertProjectInstitution(project, user);

  const membership = membershipFor(project, user.id);
  const isOwnerOrLeader = project.createdById === user.id || project.leaderId === user.id;

  if (isInstitutionManager(user.role)) {
    return { user, project, membership, canManage: true };
  }

  if (user.role === "FACULTY") {
    if (!facultyProjectAllowed(project, user, permission)) {
      throw new ForbiddenError("You are not assigned to manage this project.");
    }
    const canManage = isOwnerOrLeader || isProjectManagerRole(membership);
    return { user, project, membership, canManage };
  }

  // STUDENT: only projects they are a member of (or lead).
  if (!isOwnerOrLeader && membership === null) {
    throw new NotFoundError("Project not found.");
  }
  return { user, project, membership, canManage: false };
}

/**
 * Project ids the actor may read at all. Managers => whole institution,
 * Faculty => creator/leader/member, Student => member/leader.
 */
export async function getAccessibleProjectIds(user: Member): Promise<string[]> {
  if (!user.institutionId) return [];

  if (isInstitutionManager(user.role)) {
    const projects = await prisma.project.findMany({
      where: { institutionId: user.institutionId },
      select: { id: true },
    });
    return projects.map((project) => project.id);
  }

  if (user.role === "FACULTY") {
    const projects = await prisma.project.findMany({
      where: {
        institutionId: user.institutionId,
        OR: [
          { createdById: user.id },
          { leaderId: user.id },
          { members: { some: { userId: user.id } } },
        ],
      },
      select: { id: true },
    });
    return projects.map((project) => project.id);
  }

  const memberships = await prisma.projectMember.findMany({
    where: { userId: user.id, project: { institutionId: user.institutionId } },
    select: { projectId: true },
  });
  const led = await prisma.project.findMany({
    where: { leaderId: user.id, institutionId: user.institutionId },
    select: { id: true },
  });
  return Array.from(
    new Set([...memberships.map((member) => member.projectId), ...led.map((p) => p.id)])
  );
}

/**
 * Verify the actor may read or act on a task.
 *
 * STUDENT task:read is limited to project tasks; task:update_own_status is
 * limited to tasks assigned to that exact account.
 */
export async function requireTaskAccess(
  taskId: string,
  permission: Permission
): Promise<TaskAccess> {
  const user = await requirePermission(permission);

  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: {
      id: true,
      projectId: true,
      assignments: { select: { userId: true } },
      project: { include: { members: true } },
    },
  });

  if (!task) {
    throw new NotFoundError("Task not found.");
  }

  const project = task.project;
  assertProjectInstitution(project, user);

  const membership = membershipFor(project, user.id);
  const isOwnerOrLeader = project.createdById === user.id || project.leaderId === user.id;

  if (isInstitutionManager(user.role)) {
    return {
      user,
      task: { id: task.id, projectId: task.projectId, assignments: task.assignments },
      project,
      membership,
      canManage: true,
    };
  }

  if (user.role === "FACULTY") {
    if (!facultyProjectAllowed(project, user, permission)) {
      throw new ForbiddenError("You are not assigned to manage this project.");
    }
    return {
      user,
      task: { id: task.id, projectId: task.projectId, assignments: task.assignments },
      project,
      membership,
      canManage: isOwnerOrLeader || isProjectManagerRole(membership),
    };
  }

  // STUDENT
  if (!isOwnerOrLeader && membership === null) {
    throw new NotFoundError("Task not found.");
  }

  if (permission === "task:update_own_status") {
    const assignedToActor = task.assignments.some(
      (assignment) => assignment.userId === user.id
    );
    if (!assignedToActor) {
      throw new ForbiddenError("You can only update tasks assigned to you.");
    }
  }

  return {
    user,
    task: { id: task.id, projectId: task.projectId, assignments: task.assignments },
    project,
    membership,
    canManage: false,
  };
}

/**
 * Validate that an assignee is an active STUDENT in the actor's institution and
 * a member of the target project. Never trust a userId from the request body.
 */
export async function requireAssignableStudent(
  projectId: string,
  userId: string,
  actor: Member
): Promise<void> {
  const assignee = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      role: true,
      isActive: true,
      institutionId: true,
      memberships: { where: { projectId }, select: { id: true } },
    },
  });

  if (!assignee || assignee.institutionId !== actor.institutionId) {
    throw new NotFoundError("The selected assignee was not found.");
  }
  if (!assignee.isActive || assignee.role !== "STUDENT") {
    throw new ValidationError("Tasks can only be assigned to active students.");
  }
  if (assignee.memberships.length === 0) {
    throw new ValidationError("The selected assignee is not a member of this project.");
  }
}

/** Validate that a user may be added to a project in the actor's institution. */
export async function requireInstitutionMember(
  userId: string,
  actor: Member
): Promise<{ id: string; name: string; role: string }> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, role: true, isActive: true, institutionId: true },
  });
  if (!user || user.institutionId !== actor.institutionId) {
    throw new NotFoundError("The selected user was not found.");
  }
  if (!user.isActive) {
    throw new ValidationError("The selected user is deactivated.");
  }
  return { id: user.id, name: user.name, role: user.role };
}

export type AnalyticsScope = "institution" | "project" | "own";

/** Resolve the widest analytics scope the actor is allowed to use. */
export async function requireAnalyticsScope(): Promise<{
  user: Member;
  scope: AnalyticsScope;
  projectIds: string[];
}> {
  const user = await getActor();

  if (hasPermission(user.role, "analytics:institution")) {
    return { user, scope: "institution", projectIds: await getAccessibleProjectIds(user) };
  }
  if (hasPermission(user.role, "analytics:project")) {
    return { user, scope: "project", projectIds: await getAccessibleProjectIds(user) };
  }
  if (hasPermission(user.role, "analytics:own")) {
    return { user, scope: "own", projectIds: await getAccessibleProjectIds(user) };
  }

  throw new ForbiddenError();
}

/** Small helper used by tests/docs to inspect the matrix for a role. */
export function permissionsForRole(role: string | null | undefined): readonly Permission[] {
  if (!role || !(role in ROLE_PERMISSIONS)) return [];
  return ROLE_PERMISSIONS[role as InstitutionRole];
}
