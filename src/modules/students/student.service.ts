import "server-only";

import { getAccessibleProjectIds, requirePermission } from "@/lib/auth/authorization";
import {
  assignableRoles,
  canManageInstitutionRole,
  isInstitutionManager,
  isOwnerRole,
} from "@/lib/auth/permissions";
import { toMember } from "@/lib/mappers";
import { prisma } from "@/lib/prisma";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/lib/utils/errors";
import type { CreateStudentInput, UpdateStudentInput } from "@/lib/validations";
import type { Member } from "@/types/domain";

import { recordAudit } from "@/modules/audit";

async function loadTargetTarget(id: string) {
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) {
    throw new NotFoundError("Student not found.");
  }
  return target;
}

function assertSameInstitution(
  actorInstitutionId: string | null,
  targetInstitutionId: string | null
): void {
  if (!actorInstitutionId || actorInstitutionId !== targetInstitutionId) {
    throw new NotFoundError("Student not found.");
  }
}

async function canViewStudent(actor: Member, targetId: string): Promise<boolean> {
  if (targetId === actor.id) return true;
  if (isInstitutionManager(actor.role)) return true;

  const projectIds = await getAccessibleProjectIds(actor);
  if (projectIds.length === 0) return false;

  const membership = await prisma.projectMember.findFirst({
    where: { userId: targetId, projectId: { in: projectIds } },
    select: { id: true },
  });
  return membership !== null;
}

/**
 * List users visible to the actor.
 * - OWNER/ADMIN: everyone in the institution.
 * - FACULTY: people in projects they can access, plus themselves.
 * - STUDENT: project teammates, plus themselves.
 */
export async function listStudents(): Promise<Member[]> {
  const actor = await requirePermission("student:read");
  if (!actor.institutionId) return [actor];

  if (isInstitutionManager(actor.role)) {
    const users = await prisma.user.findMany({
      where: { institutionId: actor.institutionId },
      orderBy: { name: "asc" },
    });
    return users.map(toMember);
  }

  const projectIds = await getAccessibleProjectIds(actor);
  const visibleIds = new Set<string>([actor.id]);
  if (projectIds.length > 0) {
    const memberships = await prisma.projectMember.findMany({
      where: { projectId: { in: projectIds } },
      select: { userId: true },
    });
    for (const membership of memberships) visibleIds.add(membership.userId);
  }

  const users = await prisma.user.findMany({
    where: {
      id: { in: Array.from(visibleIds) },
      institutionId: actor.institutionId,
    },
    orderBy: { name: "asc" },
  });
  return users.map(toMember);
}

export async function getStudent(id: string): Promise<Member> {
  const actor = await requirePermission("student:read");
  const target = await loadTargetTarget(id);

  if (id !== actor.id) {
    assertSameInstitution(actor.institutionId, target.institutionId);
    if (!(await canViewStudent(actor, id))) {
      throw new NotFoundError("Student not found.");
    }
  }

  return toMember(target);
}

export async function createStudent(input: CreateStudentInput): Promise<Member> {
  const actor = await requirePermission("student:create");
  if (!actor.institutionId) {
    throw new ForbiddenError("You must belong to an institution to create users.");
  }
  if (!assignableRoles(actor.role).includes(input.role)) {
    throw new ForbiddenError("You cannot create an account with that role.");
  }

  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });
  if (existing) {
    throw new ConflictError("An account with this email already exists.");
  }

  const student = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      role: input.role,
      institutionId: actor.institutionId,
      isActive: input.isActive ?? true,
    },
  });

  await recordAudit({
    actorId: actor.id,
    institutionId: actor.institutionId,
    action: "student.create",
    resourceType: "User",
    resourceId: student.id,
    metadata: { email: student.email, role: student.role },
  });

  return toMember(student);
}

export async function updateStudent(
  id: string,
  input: UpdateStudentInput
): Promise<Member> {
  const actor = await requirePermission("student:update");
  const target = await loadTargetTarget(id);
  assertSameInstitution(actor.institutionId, target.institutionId);

  // Never allow self-promotion or self-demotion through the user form.
  if (target.id === actor.id && input.role !== undefined && input.role !== target.role) {
    throw new ForbiddenError("You cannot change your own institution role.");
  }

  // ADMIN cannot edit OWNER accounts, and only an OWNER can modify another ADMIN.
  if (isOwnerRole(target.role) && !isOwnerRole(actor.role)) {
    throw new ForbiddenError("Only an institution owner can modify an owner account.");
  }
  if (
    target.role === "ADMIN" &&
    target.id !== actor.id &&
    !isOwnerRole(actor.role)
  ) {
    throw new ForbiddenError("Only an institution owner can modify an administrator.");
  }

  if (input.role !== undefined) {
    if (input.role === "OWNER") {
      throw new ForbiddenError(
        "Ownership can only be transferred through the dedicated ownership transfer."
      );
    }
    if (!canManageInstitutionRole(actor.role, input.role)) {
      throw new ForbiddenError("You cannot assign that institution role.");
    }
  }

  if (input.isActive === false) {
    if (target.id === actor.id) {
      throw new ForbiddenError("You cannot deactivate your own account.");
    }
    if (isOwnerRole(target.role)) {
      const owners = await prisma.user.count({
        where: { institutionId: target.institutionId, role: "OWNER", isActive: true },
      });
      if (owners <= 1) {
        throw new ForbiddenError("The last institution owner cannot be deactivated.");
      }
    }
  }

  if (input.email && input.email !== target.email) {
    const existing = await prisma.user.findFirst({
      where: { email: input.email, id: { not: id } },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictError("An account with this email already exists.");
    }
  }

  const student = await prisma.user.update({
    where: { id },
    data: {
      name: input.name,
      email: input.email,
      role: input.role,
      isActive: input.isActive,
      // institutionId is deliberately never updated from client input.
    },
  });

  if (input.role !== undefined && input.role !== target.role) {
    await recordAudit({
      actorId: actor.id,
      institutionId: actor.institutionId,
      action: "student.role_change",
      resourceType: "User",
      resourceId: id,
      metadata: { from: target.role, to: input.role },
    });
  }
  if (input.isActive === false && target.isActive) {
    await recordAudit({
      actorId: actor.id,
      institutionId: actor.institutionId,
      action: "student.deactivate",
      resourceType: "User",
      resourceId: id,
    });
  }

  return toMember(student);
}

/**
 * Delete a user only when they have no contribution history. Otherwise
 * deactivate the account so reviewed work and audit data remain intact.
 */
export async function deleteStudent(id: string): Promise<void> {
  const actor = await requirePermission("student:delete");
  const target = await loadTargetTarget(id);
  assertSameInstitution(actor.institutionId, target.institutionId);

  if (target.id === actor.id) {
    throw new ForbiddenError("You cannot delete your own account.");
  }
  if (isOwnerRole(target.role)) {
    if (!isOwnerRole(actor.role)) {
      throw new ForbiddenError("Only an institution owner can delete an owner account.");
    }
    const owners = await prisma.user.count({
      where: { institutionId: target.institutionId, role: "OWNER", isActive: true },
    });
    if (owners <= 1) {
      throw new ForbiddenError("The last institution owner cannot be deleted.");
    }
  }
  if (target.role === "ADMIN" && !isOwnerRole(actor.role)) {
    throw new ForbiddenError("Only an institution owner can delete an administrator.");
  }

  const [contributions, assignments, reviews, ledProjects] = await Promise.all([
    prisma.contribution.count({ where: { memberId: id } }),
    prisma.taskAssignment.count({ where: { userId: id } }),
    prisma.contribution.count({ where: { reviewedById: id } }),
    prisma.project.count({ where: { leaderId: id } }),
  ]);

  const hasHistory =
    contributions > 0 || assignments > 0 || reviews > 0 || ledProjects > 0;

  if (hasHistory) {
    await prisma.user.update({ where: { id }, data: { isActive: false } });
    await recordAudit({
      actorId: actor.id,
      institutionId: actor.institutionId,
      action: "student.deactivate",
      resourceType: "User",
      resourceId: id,
      metadata: { reason: "historical contributions", deleted: false },
    });
    return;
  }

  await prisma.user.delete({ where: { id } });
  await recordAudit({
    actorId: actor.id,
    institutionId: actor.institutionId,
    action: "student.delete",
    resourceType: "User",
    resourceId: id,
    metadata: { email: target.email, role: target.role },
  });
}
