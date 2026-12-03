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
import { ForbiddenError, NotFoundError, ValidationError } from "@/lib/utils/errors";
import type {
  CreateProjectInput,
  ProjectMemberInput,
  UpdateProjectInput,
} from "@/lib/validations";
import type { Member, Project, ProjectMemberRole } from "@/types/domain";

import { recordProjectActivity } from "@/modules/activity-feed";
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

/**
 * Validate that `userId` may sit on a project and decide their project role.
 *
 * The institution role and the project role must agree:
 * - OWNER/ADMIN administer projects from outside; they are never members.
 * - FACULTY supervise. They are always stored as the FACULTY project role and
 *   can never be project lead, so they cannot be handed work or counted in the
 *   fairness split.
 * - STUDENT does the work: MEMBER or PROJECT_LEAD, never a supervisor.
 */
async function resolveParticipant(
  userId: string,
  actor: Member,
  requestedRole?: ProjectMemberRole
): Promise<{ id: string; name: string; role: ProjectMemberRole }> {
  const member = await requireInstitutionMember(userId, actor);

  if (member.role === "OWNER" || member.role === "ADMIN") {
    throw new ForbiddenError("Institution administrators cannot be project members.");
  }

  if (member.role === "FACULTY") {
    if (requestedRole === "PROJECT_LEAD") {
      throw new ValidationError(
        "Faculty supervise a project. Choose a student as the project lead."
      );
    }
    return { id: member.id, name: member.name, role: "FACULTY" };
  }

  if (requestedRole === "FACULTY") {
    throw new ValidationError("Only faculty can be project supervisors.");
  }
  return {
    id: member.id,
    name: member.name,
    role: requestedRole === "PROJECT_LEAD" ? "PROJECT_LEAD" : "MEMBER",
  };
}

export async function createProject(input: CreateProjectInput): Promise<Project> {
  const actor = await requirePermission("project:create");
  if (!actor.institutionId) {
    throw new ForbiddenError("You must belong to an institution to create projects.");
  }

  const leaderId = input.leaderId ?? null;

  const uniqueMemberIds = Array.from(
    new Set([...(input.memberIds ?? []), ...(leaderId ? [leaderId] : [])])
  );

  const memberRows: { userId: string; role: ProjectMemberRole }[] = [];
  for (const userId of uniqueMemberIds) {
    const member = await resolveParticipant(
      userId,
      actor,
      userId === leaderId ? "PROJECT_LEAD" : undefined
    );
    memberRows.push({ userId, role: member.role });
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
  await recordProjectActivity({
    actor,
    institutionId: actor.institutionId,
    projectId: project.id,
    projectName: project.name,
    action: "project.create",
    targetType: "Project",
    targetId: project.id,
    targetTitle: project.name,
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
    await resolveParticipant(input.leaderId, user, "PROJECT_LEAD");
  }

  const changed: string[] = [];
  if (input.name !== undefined && input.name !== project.name) changed.push("name");
  if (input.description !== undefined && input.description !== project.description) {
    changed.push("description");
  }
  if (
    input.deadline !== undefined &&
    new Date(input.deadline).getTime() !== project.deadline.getTime()
  ) {
    changed.push("deadline");
  }
  if (input.leaderId !== undefined && (input.leaderId ?? null) !== project.leaderId) {
    changed.push("leader");
  }
  if (input.status !== undefined && input.status !== project.status) {
    changed.push("status");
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

  if (changed.length > 0) {
    await recordProjectActivity({
      actor: user,
      institutionId: project.institutionId,
      projectId: id,
      projectName: updated.name,
      action: "project.update",
      targetType: "Project",
      targetId: id,
      targetTitle: updated.name,
      detail: `Changed ${changed.join(", ")}`,
    });
  }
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
  // The project row is gone, so the entry is kept with a null projectId and the
  // snapshotted name; it still appears in the actor's own History.
  await recordProjectActivity({
    actor: access.user,
    institutionId: access.project.institutionId,
    projectId: null,
    projectName: access.project.name,
    action: "project.delete",
    targetType: "Project",
    targetId: id,
    targetTitle: access.project.name,
  });
}

/** Students cannot reach this function: `project:manage_members` is not granted. */
export async function addProjectMember(
  projectId: string,
  input: ProjectMemberInput
): Promise<Project> {
  const access = await requireProjectAccess(projectId, "project:manage_members");
  const member = await resolveParticipant(input.memberId, access.user, input.role);

  await prisma.$transaction(async (tx) => {
    if (member.role === "PROJECT_LEAD") {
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
      update: { role: member.role },
      create: { projectId, userId: input.memberId, role: member.role },
    });

    if (member.role === "PROJECT_LEAD") {
      await tx.project.update({
        where: { id: projectId },
        data: { leaderId: input.memberId },
      });
    } else if (access.project.leaderId === input.memberId) {
      // Demoting the current leader must not leave `leaderId` pointing at them.
      await tx.project.update({ where: { id: projectId }, data: { leaderId: null } });
    }
  });

  await recordAudit({
    actorId: access.user.id,
    institutionId: access.project.institutionId,
    action: "project.member_add",
    resourceType: "ProjectMember",
    resourceId: input.memberId,
    metadata: { projectId, role: member.role },
  });
  await recordProjectActivity({
    actor: access.user,
    institutionId: access.project.institutionId,
    projectId,
    projectName: access.project.name,
    action: "project.member_add",
    targetType: "ProjectMember",
    targetId: input.memberId,
    targetTitle: member.name,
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
    select: { id: true, role: true, user: { select: { name: true } } },
  });
  if (!membership) {
    throw new NotFoundError("Project member not found.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.projectMember.delete({
      where: { projectId_userId: { projectId, userId: memberId } },
    });
    // A removed member must not keep work in this project: otherwise their
    // tasks stay assigned to someone who can no longer see or update them.
    await tx.taskAssignment.deleteMany({
      where: { userId: memberId, task: { projectId } },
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
  await recordProjectActivity({
    actor: access.user,
    institutionId: access.project.institutionId,
    projectId,
    projectName: access.project.name,
    action: "project.member_remove",
    targetType: "ProjectMember",
    targetId: memberId,
    targetTitle: membership.user.name,
  });

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: projectInclude,
  });
  if (!project) throw new NotFoundError("Project not found.");
  return toDomainProject(project);
}
