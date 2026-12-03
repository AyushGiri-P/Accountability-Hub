import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";

import { ProjectForm, ProjectList } from "@/components/projects";
import {
  ExpandableForm,
  LoadingPanel,
  PageHeader,
} from "@/components/shared";
import { requireUser } from "@/lib/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { createProjectAction, listProjects } from "@/modules/projects";
import { listStudents } from "@/modules/students";

export const metadata: Metadata = { title: "Projects" };

export default function ProjectsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects"
        description="Group work into projects, assign leaders and track deadlines."
      />

      <Suspense fallback={<LoadingPanel rows={4} />}>
        <ProjectsContent />
      </Suspense>
    </div>
  );
}

async function ProjectsContent() {
  await connection();
  const user = await requireUser();
  const canCreateProject = hasPermission(user.role, "project:create");

  const [projects, members] = await Promise.all([
    listProjects(),
    listStudents(),
  ]);

  const assignableMembers = members.filter(
    (member) => member.role === "STUDENT" || member.role === "FACULTY"
  );

  return (
    <>
      {canCreateProject ? (
        <ExpandableForm
          title="Start a new project"
          description="Set a deadline and choose the students who will take part."
          triggerLabel="New project"
        >
          <ProjectForm
            action={createProjectAction}
            members={assignableMembers}
            submitLabel="Create project"
          />
        </ExpandableForm>
      ) : null}

      <ProjectList projects={projects} members={members} />
    </>
  );
}
