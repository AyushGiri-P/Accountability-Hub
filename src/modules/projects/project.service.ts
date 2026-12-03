import "server-only";

import { toProject } from "@/lib/mappers";
import { prisma } from "@/lib/prisma";
import { NotFoundError } from "@/lib/utils/errors";
import type {
  CreateProjectInput,
  ProjectMemberInput,
  UpdateProjectInput,
} from "@/lib/validations";
import type { Project, ProjectMemberRole } from "@/types/domain";

const projectInclude = { members: true } as const;

export async function listProjects(institutionId?: string | null): Promise<Project[]> {
  const projects = await prisma.project.findMany({
    where: institutionId ? { institutionId } : undefined,
    include: projectInclude,
    orderBy: { createdAt: "desc" },
  });
  return projects.map(toProject);
}

export async function getProject(id: string): Promise<Project> {
  const project = await prisma.project.findUnique({
    where: { id },
    include: projectInclude,
  });
  if (!project) {
    throw new NotFoundError("Project not found.");
  }
  return toProject(project);
}

function memberRows(
  leaderId: string | null | undefined,
  memberIds: string[]
): { userId: string; role: ProjectMemberRole }[] {
  const unique = Array.from(
    new Set([...(memberIds ?? []), ...(leaderId ? [leaderId] : [])])
  );
  return unique.map((userId) => ({
    userId,
    role: userId === leaderId ? "Leader" : "Member",
  }));
}

export async function createProject(input: CreateProjectInput): Promise<Project> {
  const project = await prisma.project.create({
    data: {
      name: input.name,
      description: input.description,
      deadline: new Date(input.deadline),
      leaderId: input.leaderId ?? null,
      institutionId: input.institutionId ?? null,
      members: { create: memberRows(input.leaderId, input.memberIds) },
    },
    include: projectInclude,
  });
  return toProject(project);
}

export async function updateProject(
  id: string,
  input: UpdateProjectInput
): Promise<Project> {
  await getProject(id);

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

    // Keep membership roles in sync: exactly one Leader per project.
    if (input.leaderId) {
      await tx.projectMember.updateMany({
        where: { projectId: id, role: "Leader", userId: { not: input.leaderId } },
        data: { role: "Member" },
      });
      await tx.projectMember.upsert({
        where: { projectId_userId: { projectId: id, userId: input.leaderId } },
        update: { role: "Leader" },
        create: { projectId: id, userId: input.leaderId, role: "Leader" },
      });
    }
  });

  return getProject(id);
}

export async function deleteProject(id: string): Promise<void> {
  await getProject(id);
  await prisma.project.delete({ where: { id } });
}

export async function addProjectMember(
  projectId: string,
  input: ProjectMemberInput
): Promise<Project> {
  await getProject(projectId);

  await prisma.$transaction(async (tx) => {
    // Promote one member to Leader: demote any previous leader first so the
    // membership rows and Project.leaderId never disagree.
    if (input.role === "Leader") {
      await tx.projectMember.updateMany({
        where: { projectId, role: "Leader", userId: { not: input.memberId } },
        data: { role: "Member" },
      });
    }

    await tx.projectMember.upsert({
      where: { projectId_userId: { projectId, userId: input.memberId } },
      update: { role: input.role },
      create: { projectId, userId: input.memberId, role: input.role },
    });

    if (input.role === "Leader") {
      await tx.project.update({
        where: { id: projectId },
        data: { leaderId: input.memberId },
      });
    }
  });

  return getProject(projectId);
}

export async function removeProjectMember(
  projectId: string,
  memberId: string
): Promise<Project> {
  const project = await getProject(projectId);
  await prisma.projectMember.deleteMany({ where: { projectId, userId: memberId } });

  if (project.leaderId === memberId) {
    await prisma.project.update({
      where: { id: projectId },
      data: { leaderId: null },
    });
  }

  return getProject(projectId);
}
