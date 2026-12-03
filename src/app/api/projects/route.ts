import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { jsonError, jsonOk, parseJson, parseQuery } from "@/lib/api/http";
import { createProjectSchema, uuidSchema } from "@/lib/validations";
import { createProject, listProjects } from "@/modules/projects";

const listProjectsQuerySchema = z.object({
  institutionId: uuidSchema.optional(),
});

export async function GET(request: Request): Promise<Response> {
  try {
    const user = await requireApiUser();
    const query = parseQuery(request, listProjectsQuerySchema);
    return jsonOk(
      await listProjects(query.institutionId ?? user.institutionId)
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const user = await requireApiUser();
    const input = await parseJson(request, createProjectSchema);
    const project = await createProject({
      ...input,
      institutionId: input.institutionId ?? user.institutionId,
    });
    return jsonOk(project, 201);
  } catch (error) {
    return jsonError(error);
  }
}
