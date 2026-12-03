import { createHash, randomUUID } from "node:crypto";

import { signToken } from "@/lib/utils/crypto";
import { prisma } from "@/lib/prisma";

export function loginAs(userId: string | null): void {
  globalThis.__AUTHZ_TEST_TOKEN__ = userId
    ? signToken(
        { userId, issuedAt: Date.now() },
        process.env.AUTH_SECRET as string
      )
    : undefined;
}

export async function resetDatabase(): Promise<void> {
  await prisma.$transaction([
    prisma.auditLog.deleteMany(),
    prisma.projectActivity.deleteMany(),
    prisma.invitation.deleteMany(),
    prisma.workEvidence.deleteMany(),
    prisma.contribution.deleteMany(),
    prisma.taskEvidence.deleteMany(),
    prisma.taskAssignment.deleteMany(),
    prisma.task.deleteMany(),
    prisma.projectMember.deleteMany(),
    prisma.project.deleteMany(),
    prisma.connectedAccount.deleteMany(),
    prisma.activityRecord.deleteMany(),
    prisma.user.deleteMany(),
    prisma.institution.deleteMany(),
  ]);
}

export async function createInstitution(name: string) {
  return prisma.institution.create({
    data: { name, slug: `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${randomUUID().slice(0, 8)}` },
  });
}

export async function createUser(input: {
  name: string;
  email: string;
  role: "OWNER" | "ADMIN" | "FACULTY" | "STUDENT";
  institutionId: string | null;
  isActive?: boolean;
}) {
  return prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      role: input.role,
      institutionId: input.institutionId,
      isActive: input.isActive ?? true,
    },
  });
}

export type World = Awaited<ReturnType<typeof seedWorld>>;

export async function seedWorld() {
  const institutionA = await createInstitution("Alpha University");
  const institutionB = await createInstitution("Beta College");

  const ownerA = await createUser({
    name: "Owner A",
    email: `owner-a-${randomUUID()}@example.test`,
    role: "OWNER",
    institutionId: institutionA.id,
  });
  const adminA = await createUser({
    name: "Admin A",
    email: `admin-a-${randomUUID()}@example.test`,
    role: "ADMIN",
    institutionId: institutionA.id,
  });
  const facultyA = await createUser({
    name: "Faculty A",
    email: `faculty-a-${randomUUID()}@example.test`,
    role: "FACULTY",
    institutionId: institutionA.id,
  });
  const studentA1 = await createUser({
    name: "Student A1",
    email: `student-a1-${randomUUID()}@example.test`,
    role: "STUDENT",
    institutionId: institutionA.id,
  });
  const studentA2 = await createUser({
    name: "Student A2",
    email: `student-a2-${randomUUID()}@example.test`,
    role: "STUDENT",
    institutionId: institutionA.id,
  });

  const adminB = await createUser({
    name: "Admin B",
    email: `admin-b-${randomUUID()}@example.test`,
    role: "ADMIN",
    institutionId: institutionB.id,
  });
  const studentB = await createUser({
    name: "Student B",
    email: `student-b-${randomUUID()}@example.test`,
    role: "STUDENT",
    institutionId: institutionB.id,
  });

  const projectA = await prisma.project.create({
    data: {
      name: "Faculty-owned project",
      description: "Owned by faculty A",
      deadline: new Date("2027-06-01"),
      institutionId: institutionA.id,
      createdById: facultyA.id,
      leaderId: studentA1.id,
      members: {
        create: [
          { userId: facultyA.id, role: "FACULTY" },
          { userId: studentA1.id, role: "PROJECT_LEAD" },
          { userId: studentA2.id, role: "MEMBER" },
        ],
      },
    },
  });

  // Same institution, but faculty A neither created, leads nor supervises it.
  const projectUnrelated = await prisma.project.create({
    data: {
      name: "Unrelated project",
      description: "Managed by the owner",
      deadline: new Date("2027-07-01"),
      institutionId: institutionA.id,
      createdById: ownerA.id,
      leaderId: studentA2.id,
      members: {
        create: [{ userId: studentA2.id, role: "PROJECT_LEAD" }],
      },
    },
  });

  const projectB = await prisma.project.create({
    data: {
      name: "Institution B project",
      description: "Other tenant",
      deadline: new Date("2027-08-01"),
      institutionId: institutionB.id,
      createdById: adminB.id,
      leaderId: studentB.id,
      members: {
        create: [{ userId: studentB.id, role: "PROJECT_LEAD" }],
      },
    },
  });

  const taskA1 = await prisma.task.create({
    data: {
      projectId: projectA.id,
      title: "Student A1 task",
      description: "Owned by A1",
      effortPoints: 5,
      assignments: { create: [{ userId: studentA1.id }] },
    },
  });
  const taskA2 = await prisma.task.create({
    data: {
      projectId: projectA.id,
      title: "Student A2 task",
      description: "Owned by A2",
      effortPoints: 5,
      assignments: { create: [{ userId: studentA2.id }] },
    },
  });
  const taskB = await prisma.task.create({
    data: {
      projectId: projectB.id,
      title: "Institution B task",
      assignments: { create: [{ userId: studentB.id }] },
    },
  });

  const ownContribution = await prisma.contribution.create({
    data: {
      taskId: taskA1.id,
      projectId: projectA.id,
      memberId: studentA1.id,
      description: "A1 submitted work",
    },
  });

  return {
    institutionA,
    institutionB,
    ownerA,
    adminA,
    facultyA,
    studentA1,
    studentA2,
    adminB,
    studentB,
    projectA,
    projectUnrelated,
    projectB,
    taskA1,
    taskA2,
    taskB,
    ownContribution,
  };
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createInvitationFixture(input: {
  token: string;
  email: string;
  institutionId: string;
  role?: "FACULTY" | "STUDENT";
  expiresAt?: Date;
  usedAt?: Date | null;
  createdById?: string | null;
}) {
  return prisma.invitation.create({
    data: {
      tokenHash: hashToken(input.token),
      email: input.email,
      institutionId: input.institutionId,
      role: input.role ?? "FACULTY",
      expiresAt: input.expiresAt ?? new Date(Date.now() + 60 * 60 * 1000),
      usedAt: input.usedAt ?? null,
      createdById: input.createdById ?? null,
    },
  });
}
