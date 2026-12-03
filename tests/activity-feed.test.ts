import { beforeEach, describe, expect, it } from "vitest";

import { prisma } from "@/lib/prisma";

import * as contributionsRoute from "@/app/api/contributions/route";
import * as projectMembersRoute from "@/app/api/projects/[id]/members/route";
import * as projectActivityRoute from "@/app/api/projects/[id]/activity/route";
import * as tasksRoute from "@/app/api/tasks/route";
import * as taskIdRoute from "@/app/api/tasks/[id]/route";

import { describeActivity } from "@/lib/activity-feed";
import {
  listMyHistory,
  listProjectActivity,
  listRecentActivity,
} from "@/modules/activity-feed";
import { createProjectAction } from "@/modules/projects/project.actions";
import {
  setTaskStatusAction,
  updateTaskAction,
} from "@/modules/tasks/task.actions";
import type { ActionState } from "@/types/actions";

import { loginAs, resetDatabase, seedWorld, type World } from "./fixtures";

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
  const response = await handler(
    new Request(`http://localhost${path}`, {
      method,
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
  );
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
  const response = await handler(
    new Request(`http://localhost${path}`, {
      method,
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    }),
    { params: Promise.resolve({ id }) }
  );
  return { status: response.status, json: await response.json() };
}

describe("activity feed", () => {
  it("records a status change and shows it in the project feed, dashboard and own history", async () => {
    loginAs(world.studentA1.id);
    await setTaskStatusAction(
      formData({ id: world.taskA1.id, status: "In Progress" })
    );

    const projectFeed = await listProjectActivity(world.projectA.id);
    expect(projectFeed).toHaveLength(1);
    expect(projectFeed[0]).toMatchObject({
      actorId: world.studentA1.id,
      action: "task.status_update",
      projectName: "Faculty-owned project",
      targetTitle: "Student A1 task",
    });
    expect(projectFeed[0].detail).toContain("To Do");
    expect(projectFeed[0].detail).toContain("In Progress");

    const described = describeActivity(projectFeed[0], world.studentA2.id);
    expect(described.actor).toBe("Student A1");
    expect(described.text).toBe("updated task progress for Faculty-owned project");
    expect(describeActivity(projectFeed[0], world.studentA1.id).actor).toBe("You");

    const recent = await listRecentActivity(3);
    expect(recent.map((entry) => entry.id)).toContain(projectFeed[0].id);

    const history = await listMyHistory();
    expect(history.entries.map((entry) => entry.id)).toEqual([projectFeed[0].id]);
    expect(history.hasMore).toBe(false);
  });

  it("does not record a feed entry when the status did not change", async () => {
    loginAs(world.studentA1.id);
    await setTaskStatusAction(formData({ id: world.taskA1.id, status: "To Do" }));
    expect(await prisma.projectActivity.count()).toBe(0);
  });

  it("limits the dashboard to the requested number of entries, newest first", async () => {
    loginAs(world.facultyA.id);
    for (const title of ["One", "Two", "Three", "Four"]) {
      const response = await route(tasksRoute.POST, "POST", "/api/tasks", {
        projectId: world.projectA.id,
        title,
      });
      expect(response.status).toBe(201);
    }

    const recent = await listRecentActivity(3);
    expect(recent).toHaveLength(3);
    expect(recent[0].targetTitle).toBe("Four");

    const history = await listMyHistory({ limit: 2 });
    expect(history.entries).toHaveLength(2);
    expect(history.hasMore).toBe(true);
  });

  it("only shows project activity to people who can access the project", async () => {
    loginAs(world.studentA1.id);
    await setTaskStatusAction(
      formData({ id: world.taskA1.id, status: "In Progress" })
    );

    // Student A2 belongs to projectA too, so they can see it...
    loginAs(world.studentA2.id);
    expect(await listProjectActivity(world.projectA.id)).toHaveLength(1);

    // ...but a student in another institution cannot, and their dashboard is empty.
    loginAs(world.studentB.id);
    const response = await routeWithId(
      projectActivityRoute.GET,
      "GET",
      `/api/projects/${world.projectA.id}/activity`,
      world.projectA.id
    );
    expect(response.status).toBe(404);
    expect(await listRecentActivity(3)).toHaveLength(0);

    // Someone else's actions never appear in your own history.
    loginAs(world.studentA2.id);
    expect((await listMyHistory()).entries).toHaveLength(0);
  });

  it("keeps an entry after its project is deleted", async () => {
    loginAs(world.ownerA.id);
    await prisma.projectActivity.create({
      data: {
        institutionId: world.institutionA.id,
        projectId: world.projectUnrelated.id,
        actorId: world.ownerA.id,
        actorName: world.ownerA.name,
        action: "project.create",
        targetType: "Project",
        projectName: world.projectUnrelated.name,
      },
    });
    await prisma.project.delete({ where: { id: world.projectUnrelated.id } });

    const history = await listMyHistory();
    expect(history.entries).toHaveLength(1);
    expect(history.entries[0].projectId).toBeNull();
    expect(history.entries[0].projectName).toBe("Unrelated project");
  });
});

describe("work is only ever assigned to students", () => {
  it("rejects assigning a task to faculty through the API and the action", async () => {
    loginAs(world.ownerA.id);

    const created = await route(tasksRoute.POST, "POST", "/api/tasks", {
      projectId: world.projectA.id,
      title: "Give work to faculty",
      assignedTo: world.facultyA.id,
    });
    expect(created.status).toBe(400);

    const state = await action(updateTaskAction, {
      id: world.taskA1.id,
      assignedTo: world.facultyA.id,
    });
    expect(state.status).toBe("error");
    expect(
      (await prisma.taskAssignment.findMany({ where: { taskId: world.taskA1.id } })).map(
        (row) => row.userId
      )
    ).toEqual([world.studentA1.id]);
  });

  it("unassigns a task when the edit form submits an empty assignee", async () => {
    loginAs(world.facultyA.id);

    const state = await action(updateTaskAction, {
      id: world.taskA1.id,
      title: "Student A1 task",
      assignedTo: "",
    });
    expect(state.status).toBe("success");
    expect(
      await prisma.taskAssignment.count({ where: { taskId: world.taskA1.id } })
    ).toBe(0);
  });

  it("does not reset the assignment when an edit leaves the assignee unchanged", async () => {
    loginAs(world.facultyA.id);
    const before = await prisma.taskAssignment.findFirstOrThrow({
      where: { taskId: world.taskA1.id },
    });

    const state = await action(updateTaskAction, {
      id: world.taskA1.id,
      title: "Renamed task",
      assignedTo: world.studentA1.id,
    });
    expect(state.status).toBe("success");

    const after = await prisma.taskAssignment.findFirstOrThrow({
      where: { taskId: world.taskA1.id },
    });
    expect(after.id).toBe(before.id);
    const actions = (await prisma.projectActivity.findMany()).map((row) => row.action);
    expect(actions).toEqual(["task.update"]);
  });

  it("removes a member's task assignments in the project when they are removed", async () => {
    loginAs(world.facultyA.id);
    const { removeProjectMember } = await import(
      "@/modules/projects/project.service"
    );
    await removeProjectMember(world.projectA.id, world.studentA2.id);

    expect(
      await prisma.taskAssignment.count({ where: { taskId: world.taskA2.id } })
    ).toBe(0);
    const feed = await listProjectActivity(world.projectA.id);
    expect(feed[0].action).toBe("project.member_remove");
    expect(feed[0].targetTitle).toBe("Student A2");
  });

  it("keeps project roles consistent with institution roles", async () => {
    loginAs(world.ownerA.id);

    const facultyLead = await routeWithId(
      projectMembersRoute.POST,
      "POST",
      `/api/projects/${world.projectUnrelated.id}/members`,
      world.projectUnrelated.id,
      { memberId: world.facultyA.id, role: "PROJECT_LEAD" }
    );
    expect(facultyLead.status).toBe(400);

    const studentSupervisor = await routeWithId(
      projectMembersRoute.POST,
      "POST",
      `/api/projects/${world.projectUnrelated.id}/members`,
      world.projectUnrelated.id,
      { memberId: world.studentA1.id, role: "FACULTY" }
    );
    expect(studentSupervisor.status).toBe(400);

    const admin = await routeWithId(
      projectMembersRoute.POST,
      "POST",
      `/api/projects/${world.projectUnrelated.id}/members`,
      world.projectUnrelated.id,
      { memberId: world.adminA.id, role: "MEMBER" }
    );
    expect(admin.status).toBe(403);

    // Faculty added with the default role are stored as supervisors.
    const facultyDefault = await routeWithId(
      projectMembersRoute.POST,
      "POST",
      `/api/projects/${world.projectUnrelated.id}/members`,
      world.projectUnrelated.id,
      { memberId: world.facultyA.id }
    );
    expect(facultyDefault.status).toBe(201);
    expect(
      (
        await prisma.projectMember.findFirstOrThrow({
          where: { projectId: world.projectUnrelated.id, userId: world.facultyA.id },
        })
      ).role
    ).toBe("FACULTY");
  });

  it("does not let a project be created with a faculty leader or an administrator member", async () => {
    loginAs(world.ownerA.id);

    const facultyLeader = await action(createProjectAction, {
      name: "Faculty led",
      deadline: "2027-01-01",
      leaderId: world.facultyA.id,
    });
    expect(facultyLeader.status).toBe("error");

    const adminMember = await action(createProjectAction, {
      name: "Admin member",
      deadline: "2027-01-01",
      memberIds: [world.adminA.id, world.studentA1.id],
    });
    expect(adminMember.status).toBe("error");
    expect(await prisma.project.count({ where: { name: "Faculty led" } })).toBe(0);
    expect(await prisma.project.count({ where: { name: "Admin member" } })).toBe(0);
  });

  it("creates a project when exactly one member is selected in the form", async () => {
    loginAs(world.facultyA.id);

    const state = await action(createProjectAction, {
      name: "Single member",
      deadline: "2027-01-01",
      memberIds: [world.studentA1.id],
      leaderId: world.studentA1.id,
    });
    expect(state.status).toBe("success");

    const project = await prisma.project.findFirstOrThrow({
      where: { name: "Single member" },
      include: { members: true },
    });
    expect(project.leaderId).toBe(world.studentA1.id);
    const roles = Object.fromEntries(project.members.map((m) => [m.userId, m.role]));
    expect(roles[world.studentA1.id]).toBe("PROJECT_LEAD");
    expect(roles[world.facultyA.id]).toBe("FACULTY");
  });

  it("only lets assigned students submit contributions", async () => {
    // Faculty and administrators review work, they do not submit it.
    for (const user of [world.facultyA, world.adminA, world.ownerA]) {
      loginAs(user.id);
      const response = await route(
        contributionsRoute.POST,
        "POST",
        "/api/contributions",
        { taskId: world.taskA1.id, description: "Not my work" }
      );
      expect(response.status).toBe(403);
    }

    // A student cannot claim a teammate's task.
    loginAs(world.studentA1.id);
    const foreign = await route(
      contributionsRoute.POST,
      "POST",
      "/api/contributions",
      { taskId: world.taskA2.id, description: "Claiming A2's task" }
    );
    expect(foreign.status).toBe(403);

    // The assignee can, and it lands in the feed.
    const own = await route(contributionsRoute.POST, "POST", "/api/contributions", {
      taskId: world.taskA1.id,
      description: "Finished the work",
    });
    expect(own.status).toBe(201);
    const feed = await listProjectActivity(world.projectA.id);
    expect(feed[0]).toMatchObject({
      action: "contribution.create",
      actorId: world.studentA1.id,
      targetTitle: "Student A1 task",
    });
  });

  it("still lets a student move only their own task through the API", async () => {
    loginAs(world.studentA1.id);
    const response = await routeWithId(
      taskIdRoute.PATCH,
      "PATCH",
      `/api/tasks/${world.taskA1.id}`,
      world.taskA1.id,
      { status: "Completed" }
    );
    expect(response.status).toBe(200);
    const feed = await listProjectActivity(world.projectA.id);
    expect(feed[0].detail).toContain("Completed");
  });
});
