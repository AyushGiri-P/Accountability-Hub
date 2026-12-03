import "server-only";

import {
  getAccessibleProjectIds,
  requireInstitutionMember,
  requirePermission,
  requireProjectAccess,
  type ProjectRecord,
} from "@/lib/auth/authorization";
import { isInstitutionManager } from "@/lib/auth/permissions";
import { toProject } from "@/lib/mappers";
import { prisma } from "@/lib/prisma";
import { ForbiddenError, NotFoundError } from "@/lib/utils/errors";
import type {
  CreateProjectInput,
  ProjectMemberInput,
  UpdateProjectInput,
} from "@/lib/validations";
import type { Project } from "@/types/domain";

import { recordAudit } from "@/modules/audit";

const projectInclude = { members: true } as const;

function toDomainProject(project: ProjectRecord): Project {
  return toProject(project);
}

/** Projects visible to the actor, scoped by institution and project access. */
export async function listProjects(): Promise<Project[]> {
  const actor = await requirePermission("project:read");
  if (!actor.institutionId) return [];

  if (isInstitutionManager(actor.role)) {
    const projects = await prisma.project.findMany({
      where: { institutionId: actor.institutionId },
      include: projectInclude,
      orderBy: { createdAt: "desc" },
    });
    return projects.map(toProject);
  }

  const projectIds = await getAccessibleProjectIds(actor);
  if (projectIds.length === 0) return [];

  const projects = await prisma.project.findMany({
    where: { id: { in: projectIds }, institutionId: actor.institutionId },
    include: projectInclude,
    orderBy: { createdAt: "desc" },
  });
  return projects.map(toProject);
}

/**
 * Read a project. Cross-institution and unrelated projects return 404 so their
 * existence is not disclosed.
 */
export async function getProject(id: string): Promise<Project> {
  const access = await requireProjectAccess(id, "project:read");
  return toDomainProject(access.project);
}

function membershipRoleFor(
  userId: string,
  leaderId: string | null | undefined,
  institutionRole: string
): "PROJECT_LEAD" | "FACULTY" | "MEMBER" {
  if (leaderId && userId === leaderId) return "PROJECT_LEAD";
  if (institutionRole === "FACULTY") return "FACULTY";
  return "MEMBER";
}

export async function createProject(input: CreateProjectInput): Promise<Project> {
  const actor = await requirePermission("project:create");
  if (!actor.institutionId) {
    throw new ForbiddenError("You must belong to an institution to create projects.");
  }

  const leaderId = input.leaderId ?? null;
  if (leaderId) await requireInstitutionMember(leaderId, actor);

  const uniqueMemberIds = Array.from(
    new Set([...(input.memberIds ?? []), ...(leaderId ? [leaderId] : [])])
  );

  const memberRows: {
    userId: string;
    role: "PROJECT_LEAD" | "FACULTY" | "MEMBER";
  }[] = [];
  for (const userId of uniqueMemberIds) {
    const member = await requireInstitutionMember(userId, actor);
    memberRows.push({
      userId,
      role: membershipRoleFor(userId, leaderId, member.role),
    });
  }

  // Faculty creators have supervisor-level access even before a student leader
  // is chosen. Never add the creator as an institution administrator.
  if (
    actor.role === "FACULTY" &&
    !memberRows.some((member) => member.userId === actor.id)
  ) {
    memberRows.push({ userId: actor.id, role: "FACULTY" });
  }

  const project = await prisma.project.create({
    data: {
      name: input.name,
      description: input.description,
      deadline: new Date(input.deadline),
      leaderId,
      createdById: actor.id,
      institutionId: actor.institutionId,
      members: { create: memberRows },
    },
    include: projectInclude,
  });

  await recordAudit({
    actorId: actor.id,
    institutionId: actor.institutionId,
    action: "project.create",
    resourceType: "Project",
    resourceId: project.id,
    metadata: { name: project.name },
  });

  return toDomainProject(project);
}

export async function updateProject(
  id: string,
  input: UpdateProjectInput
): Promise<Project> {
  const access = await requireProjectAccess(id, "project:update");
  const { user, project } = access;

  if (input.leaderId) {
    await requireInstitutionMember(input.leaderId, user);
  }

  await prisma.$transaction(async (tx) => {
    await tx.project.update({
      where: { id },
      data: {
        name: input.name,
        description: input.description,
        deadline: input.deadline ? new Date(input.deadline) : undefined,
        leaderId: input.leaderId,
        status: input.status,
      },
    });

    if (input.leaderId !== undefined) {
      // Exactly one PROJECT_LEAD membership at a time.
      await tx.projectMember.updateMany({
        where: {
          projectId: id,
          role: "PROJECT_LEAD",
          ...(input.leaderId ? { userId: { not: input.leaderId } } : {}),
        },
        data: { role: "MEMBER" },
      });

      if (input.leaderId) {
        await tx.projectMember.upsert({
          where: { projectId_userId: { projectId: id, userId: input.leaderId } },
          update: { role: "PROJECT_LEAD" },
          create: { projectId: id, userId: input.leaderId, role: "PROJECT_LEAD" },
        });
      }
    }
  });

  await recordAudit({
    actorId: access.user.id,
    institutionId: project.institutionId,
    action: "project.update",
    resourceType: "Project",
    resourceId: id,
    metadata: { fields: Object.keys(input) },
  });

  const updated = await prisma.project.findUnique({
    where: { id },
    include: projectInclude,
  });
  if (!updated) throw new NotFoundError("Project not found.");
  return toDomainProject(updated);
}

export async function deleteProject(id: string): Promise<void> {
  const access = await requireProjectAccess(id, "project:delete");

  await prisma.project.delete({ where: { id } });
  await recordAudit({
    actorId: access.user.id,
    institutionId: access.project.institutionId,
    action: "project.delete",
    resourceType: "Project",
    resourceId: id,
    metadata: { name: access.project.name },
  });
}

/** Students cannot reach this function: `project:manage_members` is not granted. */
export async function addProjectMember(
  projectId: string,
  input: ProjectMemberInput
): Promise<Project> {
  const access = await requireProjectAccess(projectId, "project:manage_members");
  const member = await requireInstitutionMember(input.memberId, access.user);

  if (member.role === "OWNER" || member.role === "ADMIN") {
    throw new ForbiddenError("Institution administrators cannot be project members.");
  }

  await prisma.$transaction(async (tx) => {
    if (input.role === "PROJECT_LEAD") {
      await tx.projectMember.updateMany({
        where: {
          projectId,
          role: "PROJECT_LEAD",
          userId: { not: input.memberId },
        },
        data: { role: "MEMBER" },
      });
    }

    await tx.projectMember.upsert({
      where: { projectId_userId: { projectId, userId: input.memberId } },
      update: { role: input.role },
      create: { projectId, userId: input.memberId, role: input.role },
    });

    if (input.role === "PROJECT_LEAD") {
      await tx.project.update({
        where: { id: projectId },
        data: { leaderId: input.memberId },
      });
    }
  });

  await recordAudit({
    actorId: access.user.id,
    institutionId: access.project.institutionId,
    action: "project.member_add",
    resourceType: "ProjectMember",
    resourceId: input.memberId,
    metadata: { projectId, role: input.role },
  });

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: projectInclude,
  });
  if (!project) throw new NotFoundError("Project not found.");
  return toDomainProject(project);
}

export async function removeProjectMember(
  projectId: string,
  memberId: string
): Promise<Project> {
  const access = await requireProjectAccess(projectId, "project:manage_members");

  const membership = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId: memberId } },
    select: { id: true, role: true },
  });
  if (!membership) {
    throw new NotFoundError("Project member not found.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.projectMember.delete({
      where: { projectId_userId: { projectId, userId: memberId } },
    });
    if (access.project.leaderId === memberId) {
      await tx.project.update({ where: { id: projectId }, data: { leaderId: null } });
    }
  });

  await recordAudit({
    actorId: access.user.id,
    institutionId: access.project.institutionId,
    action: "project.member_remove",
    resourceType: "ProjectMember",
    resourceId: memberId,
    metadata: { projectId, role: membership.role },
  });

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: projectInclude,
  });
  if (!project) throw new NotFoundError("Project not found.");
  return toDomainProject(project);
}
