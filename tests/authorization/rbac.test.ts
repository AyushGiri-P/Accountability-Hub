import { beforeEach, describe, expect, it } from "vitest";

import { prisma } from "@/lib/prisma";

import * as authRegisterRoute from "@/app/api/auth/register/route";
import * as projectMembersRoute from "@/app/api/projects/[id]/members/route";
import * as projectIdRoute from "@/app/api/projects/[id]/route";
import * as studentIdRoute from "@/app/api/students/[id]/route";
import * as studentsRoute from "@/app/api/students/route";
import * as contributionReviewRoute from "@/app/api/contributions/[id]/review/route";
import * as contributionsRoute from "@/app/api/contributions/route";
import * as taskIdRoute from "@/app/api/tasks/[id]/route";
import * as tasksRoute from "@/app/api/tasks/route";

import {
  reviewContributionAction,
} from "@/modules/contributions/contribution.actions";
import {
  createStudentAction,
  deleteStudentAction,
  updateStudentAction,
} from "@/modules/students/student.actions";
import { transferOwnershipAction } from "@/modules/institutions/institution.actions";
import {
  createProjectAction,
} from "@/modules/projects/project.actions";
import {
  createTaskAction,
  deleteTaskAction,
  setTaskStatusAction,
  updateTaskAction,
} from "@/modules/tasks/task.actions";
import { createTask } from "@/modules/tasks/task.service";
import type { ActionState } from "@/types/actions";

import {
  createInvitationFixture,
  loginAs,
  resetDatabase,
  seedWorld,
  type World,
} from "../fixtures";

let world: World;

beforeEach(async () => {
  await resetDatabase();
  world = await seedWorld();
  loginAs(null);
});

function formData(values: Record<string, string | string[]>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) {
    if (Array.isArray(value)) {
      for (const item of value) data.append(key, item);
    } else {
      data.set(key, value);
    }
  }
  return data;
}

async function action(
  runner: (state: ActionState, data: FormData) => Promise<ActionState>,
  values: Record<string, string | string[]>
): Promise<ActionState> {
  return runner({ status: "idle" }, formData(values));
}

async function route(
  handler: (input: Request) => Promise<Response>,
  method: string,
  path: string,
  body?: unknown
): Promise<{ status: number; json: unknown }> {
  const requestInit: RequestInit = {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  };
  const response = await handler(new Request(`http://localhost${path}`, requestInit));
  return { status: response.status, json: await response.json() };
}

async function routeWithId(
  handler: (
    input: Request,
    context: { params: Promise<{ id: string }> }
  ) => Promise<Response>,
  method: string,
  path: string,
  id: string,
  body?: unknown
): Promise<{ status: number; json: unknown }> {
  const requestInit: RequestInit = {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  };
  const response = await handler(
    new Request(`http://localhost${path}`, requestInit),
    { params: Promise.resolve({ id }) }
  );
  return { status: response.status, json: await response.json() };
}

describe("RBAC authorization", () => {
  it("TEST 1: a STUDENT cannot create a task through actions or the API", async () => {
    loginAs(world.studentA1.id);
    const before = await prisma.task.count();

    const state = await action(createTaskAction, {
      projectId: world.projectA.id,
      title: "Student-created task",
      description: "should fail",
    });
    expect(state.status).toBe("error");

    const response = await route(tasksRoute.POST, "POST", "/api/tasks", {
      projectId: world.projectA.id,
      title: "Student-created task",
    });
    expect(response.status).toBe(403);
    expect(await prisma.task.count()).toBe(before);
  });

  it("TEST 2: a STUDENT cannot delete a task", async () => {
    loginAs(world.studentA1.id);

    await expect(
      deleteTaskAction(formData({ id: world.taskA1.id }))
    ).rejects.toThrow(/permission/i);

    const response = await routeWithId(
      taskIdRoute.DELETE,
      "DELETE",
      `/api/tasks/${world.taskA1.id}`,
      world.taskA1.id
    );
    expect(response.status).toBe(403);
    expect(await prisma.task.count({ where: { id: world.taskA1.id } })).toBe(1);
  });

  it("TEST 3: a STUDENT cannot create another student", async () => {
    loginAs(world.studentA1.id);
    const before = await prisma.user.count();

    const state = await action(createStudentAction, {
      name: "Rogue Student",
      email: `rogue-${Date.now()}@example.test`,
      role: "STUDENT",
    });
    expect(state.status).toBe("error");

    const response = await route(studentsRoute.POST, "POST", "/api/students", {
      name: "Rogue Student",
      email: `rogue-api-${Date.now()}@example.test`,
      role: "STUDENT",
    });
    expect(response.status).toBe(403);
    expect(await prisma.user.count()).toBe(before);
  });

  it("TEST 4: a STUDENT cannot delete another student", async () => {
    loginAs(world.studentA1.id);

    await expect(
      deleteStudentAction(formData({ id: world.studentA2.id }))
    ).rejects.toThrow(/permission/i);

    const response = await routeWithId(
      studentIdRoute.DELETE,
      "DELETE",
      `/api/students/${world.studentA2.id}`,
      world.studentA2.id
    );
    expect(response.status).toBe(403);
    expect(
      await prisma.user.count({ where: { id: world.studentA2.id } })
    ).toBe(1);
  });

  it("TEST 5: a STUDENT cannot assign tasks", async () => {
    loginAs(world.studentA1.id);

    const updateState = await action(updateTaskAction, {
      id: world.taskA1.id,
      assignedTo: world.studentA2.id,
    });
    expect(updateState.status).toBe("error");

    const response = await routeWithId(
      taskIdRoute.PATCH,
      "PATCH",
      `/api/tasks/${world.taskA1.id}`,
      world.taskA1.id,
      { assignedTo: world.studentA2.id }
    );
    expect(response.status).toBe(403);

    const assignments = await prisma.taskAssignment.findMany({
      where: { taskId: world.taskA1.id },
    });
    expect(assignments.map((assignment) => assignment.userId)).toEqual([
      world.studentA1.id,
    ]);
  });

  it("TEST 6: a STUDENT can update the status of their own assigned task", async () => {
    loginAs(world.studentA1.id);

    await setTaskStatusAction(
      formData({ id: world.taskA1.id, status: "In Progress" })
    );
    expect(
      (await prisma.task.findUnique({ where: { id: world.taskA1.id } }))?.status
    ).toBe("InProgress");

    const response = await routeWithId(
      taskIdRoute.PATCH,
      "PATCH",
      `/api/tasks/${world.taskA1.id}`,
      world.taskA1.id,
      { status: "Completed" }
    );
    expect(response.status).toBe(200);
    expect(
      (await prisma.task.findUnique({ where: { id: world.taskA1.id } }))?.status
    ).toBe("Completed");
  });

  it("TEST 7: a STUDENT cannot update another student's task", async () => {
    loginAs(world.studentA1.id);

    await expect(
      setTaskStatusAction(
        formData({ id: world.taskA2.id, status: "Completed" })
      )
    ).rejects.toThrow(/assigned to you/i);

    const response = await routeWithId(
      taskIdRoute.PATCH,
      "PATCH",
      `/api/tasks/${world.taskA2.id}`,
      world.taskA2.id,
      { status: "Completed" }
    );
    expect(response.status).toBe(403);
    expect(
      (await prisma.task.findUnique({ where: { id: world.taskA2.id } }))?.status
    ).toBe("Todo");
  });

  it("TEST 8: a FACULTY member can create tasks in an authorized project", async () => {
    loginAs(world.facultyA.id);

    const state = await action(createTaskAction, {
      projectId: world.projectA.id,
      title: "Faculty task",
      assignedTo: world.studentA1.id,
    });
    expect(state.status).toBe("success");

    const response = await route(tasksRoute.POST, "POST", "/api/tasks", {
      projectId: world.projectA.id,
      title: "Faculty API task",
      assignedTo: world.studentA2.id,
    });
    expect(response.status).toBe(201);
    expect(await prisma.task.count({ where: { projectId: world.projectA.id } })).toBe(
      4
    );
  });

  it("TEST 9: a FACULTY member cannot create tasks in an unrelated project", async () => {
    loginAs(world.facultyA.id);

    const state = await action(createTaskAction, {
      projectId: world.projectUnrelated.id,
      title: "Should not exist",
    });
    expect(state.status).toBe("error");

    const response = await route(tasksRoute.POST, "POST", "/api/tasks", {
      projectId: world.projectUnrelated.id,
      title: "Should not exist",
    });
    expect(response.status).toBe(403);
    expect(
      await prisma.task.count({ where: { projectId: world.projectUnrelated.id } })
    ).toBe(0);
  });

  it("TEST 10: an ADMIN can manage students in their institution", async () => {
    loginAs(world.adminA.id);
    const email = `managed-${Date.now()}@example.test`;

    const state = await action(createStudentAction, {
      name: "Managed Student",
      email,
      role: "STUDENT",
    });
    expect(state.status).toBe("success");

    const created = await prisma.user.findUnique({ where: { email } });
    expect(created?.institutionId).toBe(world.institutionA.id);
    expect(created?.role).toBe("STUDENT");

    const apiEmail = `managed-api-${Date.now()}@example.test`;
    const response = await route(studentsRoute.POST, "POST", "/api/students", {
      name: "Managed API Student",
      email: apiEmail,
      role: "STUDENT",
    });
    expect(response.status).toBe(201);
    const apiCreated = await prisma.user.findUnique({
      where: { email: apiEmail },
    });
    expect(apiCreated?.institutionId).toBe(world.institutionA.id);
  });

  it("TEST 11: an ADMIN cannot modify another institution's students", async () => {
    loginAs(world.adminB.id);

    const state = await action(updateStudentAction, {
      id: world.studentA1.id,
      name: "Hijacked",
    });
    expect(state.status).toBe("error");

    const response = await routeWithId(
      studentIdRoute.PATCH,
      "PATCH",
      `/api/students/${world.studentA1.id}`,
      world.studentA1.id,
      { name: "Hijacked" }
    );
    expect(response.status).toBe(404);
    expect(
      (await prisma.user.findUnique({ where: { id: world.studentA1.id } }))?.name
    ).toBe("Student A1");
  });

  it("TEST 12: a user cannot promote themselves to ADMIN or OWNER", async () => {
    loginAs(world.studentA1.id);

    const state = await action(updateStudentAction, {
      id: world.studentA1.id,
      role: "ADMIN",
    });
    expect(state.status).toBe("error");
    expect(
      (await prisma.user.findUnique({ where: { id: world.studentA1.id } }))?.role
    ).toBe("STUDENT");

    const response = await routeWithId(
      studentIdRoute.PATCH,
      "PATCH",
      `/api/students/${world.studentA1.id}`,
      world.studentA1.id,
      { role: "OWNER" }
    );
    expect(response.status).toBe(403);

    loginAs(world.adminA.id);
    const adminState = await action(updateStudentAction, {
      id: world.adminA.id,
      role: "OWNER",
    });
    expect(adminState.status).toBe("error");
    expect(
      (await prisma.user.findUnique({ where: { id: world.adminA.id } }))?.role
    ).toBe("ADMIN");
  });

  it("TEST 13: a STUDENT cannot approve their own contribution", async () => {
    loginAs(world.studentA1.id);

    const state = await action(reviewContributionAction, {
      id: world.ownContribution.id,
      reviewStatus: "Approved",
    });
    expect(state.status).toBe("error");

    const response = await routeWithId(
      contributionReviewRoute.PATCH,
      "PATCH",
      `/api/contributions/${world.ownContribution.id}/review`,
      world.ownContribution.id,
      { reviewStatus: "Approved" }
    );
    expect(response.status).toBe(403);

    const after = await prisma.contribution.findUnique({
      where: { id: world.ownContribution.id },
    });
    expect(after?.reviewStatus).toBe("Pending");
  });

  it("TEST 14: expired or used invitations cannot grant access", async () => {
    const expiredToken = `expired-token-${Date.now()}-abcdefghijklmnop`;
    const expiredEmail = `expired-${Date.now()}@example.test`;
    await createInvitationFixture({
      token: expiredToken,
      email: expiredEmail,
      institutionId: world.institutionA.id,
      expiresAt: new Date(Date.now() - 60_000),
    });

    const expired = await route(authRegisterRoute.POST, "POST", "/api/auth/register", {
      name: "Expired Invitee",
      email: expiredEmail,
      password: "password123",
      invitationToken: expiredToken,
    });
    expect(expired.status).toBe(400);
    expect(await prisma.user.findUnique({ where: { email: expiredEmail } })).toBeNull();

    const usedToken = `used-token-${Date.now()}-abcdefghijklmnop`;
    const usedEmail = `used-${Date.now()}@example.test`;
    await createInvitationFixture({
      token: usedToken,
      email: usedEmail,
      institutionId: world.institutionA.id,
      usedAt: new Date(),
    });

    const used = await route(authRegisterRoute.POST, "POST", "/api/auth/register", {
      name: "Used Invitee",
      email: usedEmail,
      password: "password123",
      invitationToken: usedToken,
    });
    expect(used.status).toBe(400);
    expect(await prisma.user.findUnique({ where: { email: usedEmail } })).toBeNull();

    // A valid unused invitation does grant exactly the invited role.
    const validToken = `valid-token-${Date.now()}-abcdefghijklmnop`;
    const validEmail = `valid-${Date.now()}@example.test`;
    await createInvitationFixture({
      token: validToken,
      email: validEmail,
      institutionId: world.institutionA.id,
      role: "FACULTY",
    });

    const valid = await route(authRegisterRoute.POST, "POST", "/api/auth/register", {
      name: "Valid Invitee",
      email: validEmail,
      password: "password123",
      invitationToken: validToken,
    });
    expect(valid.status).toBe(201);
    const invited = await prisma.user.findUnique({ where: { email: validEmail } });
    expect(invited?.role).toBe("FACULTY");
    expect(invited?.institutionId).toBe(world.institutionA.id);

    // Single-use: the same token cannot be replayed.
    const replay = await route(authRegisterRoute.POST, "POST", "/api/auth/register", {
      name: "Replay Invitee",
      email: `replay-${Date.now()}@example.test`,
      password: "password123",
      invitationToken: validToken,
    });
    expect(replay.status).toBe(400);
  });

  it("TEST 15: a STUDENT cannot bypass permissions by calling API endpoints directly", async () => {
    loginAs(world.studentA1.id);

    const [createTaskResponse, deleteTaskResponse, createStudentResponse, updateProjectResponse, addMemberResponse, reviewResponse, crossTenantProject] =
      await Promise.all([
        route(tasksRoute.POST, "POST", "/api/tasks", {
          projectId: world.projectA.id,
          title: "Bypass attempt",
        }),
        routeWithId(
          taskIdRoute.DELETE,
          "DELETE",
          `/api/tasks/${world.taskA1.id}`,
          world.taskA1.id
        ),
        route(studentsRoute.POST, "POST", "/api/students", {
          name: "Bypass",
          email: `bypass-${Date.now()}@example.test`,
          role: "STUDENT",
        }),
        routeWithId(
          projectIdRoute.PATCH,
          "PATCH",
          `/api/projects/${world.projectA.id}`,
          world.projectA.id,
          { name: "Hijacked project" }
        ),
        routeWithId(
          projectMembersRoute.POST,
          "POST",
          `/api/projects/${world.projectA.id}/members`,
          world.projectA.id,
          { memberId: world.studentB.id, role: "PROJECT_LEAD" }
        ),
        routeWithId(
          contributionReviewRoute.PATCH,
          "PATCH",
          `/api/contributions/${world.ownContribution.id}/review`,
          world.ownContribution.id,
          { reviewStatus: "Approved" }
        ),
        routeWithId(
          projectIdRoute.GET,
          "GET",
          `/api/projects/${world.projectB.id}`,
          world.projectB.id
        ),
      ]);

    expect(createTaskResponse.status).toBe(403);
    expect(deleteTaskResponse.status).toBe(403);
    expect(createStudentResponse.status).toBe(403);
    expect(updateProjectResponse.status).toBe(403);
    expect(addMemberResponse.status).toBe(403);
    expect(reviewResponse.status).toBe(403);
    // Cross-institution project existence is not disclosed.
    expect(crossTenantProject.status).toBe(404);

    // Direct service invocation is protected too, not just the HTTP boundary.
    await expect(
      createTask({
        projectId: world.projectA.id,
        title: "Direct service bypass",
        description: "",
        priority: "Medium",
        status: "To Do",
        effortPoints: 0,
      })
    ).rejects.toThrow(/permission/i);

    // Student-created contributions are always attributed to the session user.
    const contribution = await route(
      contributionsRoute.POST,
      "POST",
      "/api/contributions",
      {
        taskId: world.taskA1.id,
        memberId: world.studentA2.id,
        description: "Trying to impersonate A2",
      }
    );
    expect(contribution.status).toBe(201);
    const created = await prisma.contribution.findFirst({
      where: { description: "Trying to impersonate A2" },
    });
    expect(created?.memberId).toBe(world.studentA1.id);
  });

  it("blocks students from adding project members and promoting themselves", async () => {
    loginAs(world.studentA1.id);

    const state = await action(createProjectAction, {
      name: "Student project",
      description: "",
      deadline: "2027-01-01",
    });
    expect(state.status).toBe("error");

    const response = await routeWithId(
      projectMembersRoute.POST,
      "POST",
      `/api/projects/${world.projectA.id}/members`,
      world.projectA.id,
      { memberId: world.studentA1.id, role: "PROJECT_LEAD" }
    );
    expect(response.status).toBe(403);
  });

  it("keeps institution data isolated for faculty and project reads", async () => {
    loginAs(world.adminB.id);

    const otherInstitutionStudent = await routeWithId(
      studentIdRoute.GET,
      "GET",
      `/api/students/${world.studentA1.id}`,
      world.studentA1.id
    );
    expect(otherInstitutionStudent.status).toBe(404);

    const otherInstitutionProject = await routeWithId(
      projectIdRoute.GET,
      "GET",
      `/api/projects/${world.projectA.id}`,
      world.projectA.id
    );
    expect(otherInstitutionProject.status).toBe(404);

    loginAs(world.facultyA.id);
    const facultyUnrelatedUpdate = await routeWithId(
      projectIdRoute.PATCH,
      "PATCH",
      `/api/projects/${world.projectUnrelated.id}`,
      world.projectUnrelated.id,
      { name: "Faculty hijack" }
    );
    expect(facultyUnrelatedUpdate.status).toBe(403);
  });

  it("prevents faculty from reviewing contributions outside their projects", async () => {
    // A contribution in the unrelated project, authored by student A2.
    const unrelatedTask = await prisma.task.findFirst({
      where: { projectId: world.projectUnrelated.id },
    });
    const contribution = await prisma.contribution.create({
      data: {
        taskId:
          unrelatedTask?.id ??
          (
            await prisma.task.create({
              data: {
                projectId: world.projectUnrelated.id,
                title: "Unrelated task",
              },
            })
          ).id,
        projectId: world.projectUnrelated.id,
        memberId: world.studentA2.id,
        description: "Unrelated contribution",
      },
    });

    loginAs(world.facultyA.id);
    const state = await action(reviewContributionAction, {
      id: contribution.id,
      reviewStatus: "Approved",
    });
    expect(state.status).toBe("error");
    expect(
      (await prisma.contribution.findUnique({ where: { id: contribution.id } }))
        ?.reviewStatus
    ).toBe("Pending");
  });

  it("only an owner can transfer ownership and the last owner stays protected", async () => {
    loginAs(world.adminA.id);
    const denied = await action(transferOwnershipAction, {
      targetUserId: world.adminA.id,
    });
    expect(denied.status).toBe("error");

    loginAs(world.ownerA.id);
    const transferred = await action(transferOwnershipAction, {
      targetUserId: world.adminA.id,
    });
    expect(transferred.status).toBe("success");

    expect(
      (await prisma.user.findUnique({ where: { id: world.ownerA.id } }))?.role
    ).toBe("ADMIN");
    expect(
      (await prisma.user.findUnique({ where: { id: world.adminA.id } }))?.role
    ).toBe("OWNER");

    // The previous owner (now ADMIN) cannot deactivate the only owner.
    const protectedState = await action(updateStudentAction, {
      id: world.adminA.id,
      isActive: "false",
    });
    expect(protectedState.status).toBe("error");
    expect(
      (await prisma.user.findUnique({ where: { id: world.adminA.id } }))?.isActive
    ).toBe(true);
  });

  it("only an OWNER can create ADMIN accounts", async () => {
    loginAs(world.adminA.id);
    const denied = await action(createStudentAction, {
      name: "Rogue Admin",
      email: `rogue-admin-${Date.now()}@example.test`,
      role: "ADMIN",
    });
    expect(denied.status).toBe("error");

    loginAs(world.ownerA.id);
    const allowed = await action(createStudentAction, {
      name: "Second Admin",
      email: `second-admin-${Date.now()}@example.test`,
      role: "ADMIN",
    });
    expect(allowed.status).toBe("success");
    expect(
      await prisma.user.count({
        where: { institutionId: world.institutionA.id, role: "ADMIN" },
      })
    ).toBeGreaterThanOrEqual(2);
  });

  it("does not create an institution or OWNER during public registration", async () => {
    const email = `public-${Date.now()}@example.test`;
    const institutionsBefore = await prisma.institution.count();

    const response = await route(authRegisterRoute.POST, "POST", "/api/auth/register", {
      name: "Public User",
      email,
      password: "password123",
      institutionName: "Self-Made University",
      role: "OWNER",
      institutionId: world.institutionA.id,
    });

    expect(response.status).toBe(201);
    const user = await prisma.user.findUnique({ where: { email } });
    expect(user?.role).toBe("STUDENT");
    expect(user?.institutionId).toBeNull();
    expect(await prisma.institution.count()).toBe(institutionsBefore);
  });
});
