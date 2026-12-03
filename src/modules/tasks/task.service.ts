import "server-only";

import {
  getAccessibleProjectIds,
  requireAssignableStudent,
  requirePermission,
  requireProjectAccess,
  requireTaskAccess,
} from "@/lib/auth/authorization";
import { isInstitutionManager } from "@/lib/auth/permissions";
import { toPrismaTaskStatus, toTask } from "@/lib/mappers";
import { prisma } from "@/lib/prisma";
import { ForbiddenError, NotFoundError } from "@/lib/utils/errors";
import type { CreateTaskInput, UpdateTaskInput } from "@/lib/validations";
import type { Task, TaskStatus } from "@/types/domain";

import { recordAudit } from "@/modules/audit";

const taskInclude = { assignments: true, evidence: true } as const;

export type TaskFilters = {
  projectId?: string;
  assignedTo?: string;
  status?: TaskStatus;
};

/**
 * Tasks visible to the actor.
 * - OWNER/ADMIN: every task in the institution.
 * - FACULTY: tasks in projects they own/lead/manage/belong to.
 * - STUDENT: only tasks assigned to their own account.
 */
export async function listTasks(filters: TaskFilters = {}): Promise<Task[]> {
  const actor = await requirePermission("task:read");
  if (!actor.institutionId) return [];

  const baseWhere = {
    projectId: filters.projectId,
    project: { institutionId: actor.institutionId },
    status: filters.status ? toPrismaTaskStatus(filters.status) : undefined,
  };

  if (isInstitutionManager(actor.role)) {
    const tasks = await prisma.task.findMany({
      where: {
        ...baseWhere,
        assignments: filters.assignedTo
          ? { some: { userId: filters.assignedTo } }
          : undefined,
      },
      include: taskInclude,
      orderBy: [{ status: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }],
    });
    return tasks.map(toTask);
  }

  if (actor.role === "FACULTY") {
    const projectIds = await getAccessibleProjectIds(actor);
    if (projectIds.length === 0) return [];
    const tasks = await prisma.task.findMany({
      where: {
        ...baseWhere,
        projectId: filters.projectId
          ? filters.projectId
          : { in: projectIds },
        assignments: filters.assignedTo
          ? { some: { userId: filters.assignedTo } }
          : undefined,
      },
      include: taskInclude,
      orderBy: [{ status: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }],
    });
    return tasks.map(toTask);
  }

  // STUDENT: ignore any client-supplied assignee filter that is not themselves.
  if (filters.assignedTo && filters.assignedTo !== actor.id) {
    return [];
  }

  const tasks = await prisma.task.findMany({
    where: {
      ...baseWhere,
      assignments: { some: { userId: actor.id } },
    },
    include: taskInclude,
    orderBy: [{ status: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }],
  });
  return tasks.map(toTask);
}

export async function getTask(id: string): Promise<Task> {
  await requireTaskAccess(id, "task:read");
  const task = await prisma.task.findUnique({ where: { id }, include: taskInclude });
  if (!task) {
    throw new NotFoundError("Task not found.");
  }
  return toTask(task);
}

export async function createTask(input: CreateTaskInput): Promise<Task> {
  const actor = await requirePermission("task:create");
  const access = await requireProjectAccess(input.projectId, "task:create");

  if (input.assignedTo) {
    await requireAssignableStudent(input.projectId, input.assignedTo, actor);
  }

  const task = await prisma.task.create({
    data: {
      projectId: input.projectId,
      title: input.title,
      description: input.description,
      priority: input.priority,
      status: toPrismaTaskStatus(input.status),
      effortPoints: input.effortPoints,
      dueDate: input.dueDate ? new Date(input.dueDate) : null,
      completedAt: input.status === "Completed" ? new Date() : null,
      assignments: input.assignedTo
        ? { create: [{ userId: input.assignedTo }] }
        : undefined,
    },
    include: taskInclude,
  });

  await recordAudit({
    actorId: actor.id,
    institutionId: access.project.institutionId,
    action: "task.create",
    resourceType: "Task",
    resourceId: task.id,
    metadata: {
      projectId: access.project.id,
      assignedTo: input.assignedTo ?? null,
    },
  });

  return toTask(task);
}

/** Edit task details/assignment. STUDENT does not hold `task:update`. */
export async function updateTask(id: string, input: UpdateTaskInput): Promise<Task> {
  const access = await requireTaskAccess(id, "task:update");
  const existing = await prisma.task.findUnique({ where: { id }, include: taskInclude });
  if (!existing) {
    throw new NotFoundError("Task not found.");
  }

  if (input.assignedTo) {
    await requireAssignableStudent(existing.projectId, input.assignedTo, access.user);
  }

  await prisma.$transaction(async (tx) => {
    await tx.task.update({
      where: { id },
      data: {
        title: input.title,
        description: input.description,
        priority: input.priority,
        effortPoints: input.effortPoints,
        dueDate:
          input.dueDate === undefined
            ? undefined
            : input.dueDate
              ? new Date(input.dueDate)
              : null,
        status: input.status ? toPrismaTaskStatus(input.status) : undefined,
        completedAt:
          input.status === undefined
            ? undefined
            : input.status === "Completed"
              ? existing.completedAt ?? new Date()
              : null,
      },
    });

    if (input.assignedTo !== undefined) {
      await tx.taskAssignment.deleteMany({ where: { taskId: id } });
      if (input.assignedTo) {
        await tx.taskAssignment.create({
          data: { taskId: id, userId: input.assignedTo },
        });
      }
    }
  });

  await recordAudit({
    actorId: access.user.id,
    institutionId: access.project.institutionId,
    action: input.assignedTo !== undefined ? "task.assign" : "task.update",
    resourceType: "Task",
    resourceId: id,
    metadata: {
      projectId: existing.projectId,
      ...(input.assignedTo !== undefined ? { assignedTo: input.assignedTo } : {}),
    },
  });

  const task = await prisma.task.findUnique({ where: { id }, include: taskInclude });
  if (!task) throw new NotFoundError("Task not found.");
  return toTask(task);
}

/**
 * Status-only update.
 *
 * Managers and authorized faculty may move any permitted task; a STUDENT may
 * move only a task assigned to their own account (enforced by
 * `requireTaskAccess`). No other task fields can be changed here.
 */
export async function updateTaskStatus(id: string, status: TaskStatus): Promise<Task> {
  const access = await requireTaskAccess(id, "task:update_own_status");
  const existing = await prisma.task.findUnique({ where: { id }, include: taskInclude });
  if (!existing) throw new NotFoundError("Task not found.");

  const task = await prisma.task.update({
    where: { id },
    data: {
      status: toPrismaTaskStatus(status),
      completedAt:
        status === "Completed" ? existing.completedAt ?? new Date() : null,
    },
    include: taskInclude,
  });

  await recordAudit({
    actorId: access.user.id,
    institutionId: access.project.institutionId,
    action: "task.status_update",
    resourceType: "Task",
    resourceId: id,
    metadata: { from: existing.status, to: toPrismaTaskStatus(status) },
  });

  return toTask(task);
}

export async function deleteTask(id: string): Promise<void> {
  const access = await requireTaskAccess(id, "task:delete");

  await prisma.task.delete({ where: { id } });
  await recordAudit({
    actorId: access.user.id,
    institutionId: access.project.institutionId,
    action: "task.delete",
    resourceType: "Task",
    resourceId: id,
    metadata: { projectId: access.task.projectId },
  });
}

/** Guard for callers that want an explicit student check. */
export async function assertCanCreateTask(projectId: string): Promise<void> {
  const actor = await requirePermission("task:create");
  if (actor.role === "STUDENT") {
    throw new ForbiddenError();
  }
  await requireProjectAccess(projectId, "task:create");
}
