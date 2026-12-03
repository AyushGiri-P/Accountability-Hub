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

  const [projects, members] = await Promise.all([
    listProjects(user.institutionId),
    listStudents(user.institutionId),
  ]);

  return (
    <>
      <ExpandableForm
        title="Start a new project"
        description="Set a deadline and choose the students who will take part."
        triggerLabel="New project"
      >
        <ProjectForm
          action={createProjectAction}
          members={members}
          submitLabel="Create project"
        />
      </ExpandableForm>

      <ProjectList projects={projects} members={members} />
    </>
  );
}