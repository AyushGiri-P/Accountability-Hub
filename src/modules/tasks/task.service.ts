import "server-only";

import { toPrismaTaskStatus, toTask } from "@/lib/mappers";
import { prisma } from "@/lib/prisma";
import { NotFoundError } from "@/lib/utils/errors";
import type { CreateTaskInput, UpdateTaskInput } from "@/lib/validations";
import type { Task, TaskStatus } from "@/types/domain";

const taskInclude = { assignments: true, evidence: true } as const;

export type TaskFilters = {
  projectId?: string;
  assignedTo?: string;
  status?: TaskStatus;
  institutionId?: string | null;
};

export async function listTasks(filters: TaskFilters = {}): Promise<Task[]> {
  const tasks = await prisma.task.findMany({
    where: {
      projectId: filters.projectId,
      project: filters.institutionId
        ? { institutionId: filters.institutionId }
        : undefined,
      status: filters.status ? toPrismaTaskStatus(filters.status) : undefined,
      assignments: filters.assignedTo
        ? { some: { userId: filters.assignedTo } }
        : undefined,
    },
    include: taskInclude,
    orderBy: [{ status: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }],
  });
  return tasks.map(toTask);
}

export async function getTask(id: string): Promise<Task> {
  const task = await prisma.task.findUnique({ where: { id }, include: taskInclude });
  if (!task) {
    throw new NotFoundError("Task not found.");
  }
  return toTask(task);
}

export async function createTask(input: CreateTaskInput): Promise<Task> {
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
  return toTask(task);
}

export async function updateTask(id: string, input: UpdateTaskInput): Promise<Task> {
  const existing = await getTask(id);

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
              ? (existing.completedAt ? new Date(existing.completedAt) : new Date())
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

  return getTask(id);
}

export async function updateTaskStatus(id: string, status: TaskStatus): Promise<Task> {
  return updateTask(id, { status });
}

export async function deleteTask(id: string): Promise<void> {
  await getTask(id);
  await prisma.task.delete({ where: { id } });
}
