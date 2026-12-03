import { FolderKanban } from "lucide-react";

import { EmptyState } from "@/components/shared";
import type { Member, Project } from "@/types";

import { ProjectCard } from "./ProjectCard";

export function ProjectList({
  projects,
  members,
}: {
  projects: Project[];
  members: Member[];
}) {
  if (projects.length === 0) {
    return (
      <EmptyState
        icon={FolderKanban}
        title="No projects yet"
        description="Create your first project to start assigning tasks and tracking contributions."
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {projects.map((project) => (
        <ProjectCard key={project.id} project={project} members={members} />
      ))}
    </div>
  );
}
