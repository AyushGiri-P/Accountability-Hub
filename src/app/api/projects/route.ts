import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { jsonError, jsonOk, parseJson, parseQuery } from "@/lib/api/http";
import { createProjectSchema, uuidSchema } from "@/lib/validations";
import { createProject, listProjects } from "@/modules/projects";

/** Ignored for backwards compatibility; scoped from the session instead. */
const listProjectsQuerySchema = z.object({
  institutionId: uuidSchema.optional(),
});

export async function GET(request: Request): Promise<Response> {
  try {
    await requireApiUser();
    parseQuery(request, listProjectsQuerySchema);
    return jsonOk(await listProjects());
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    await requireApiUser();
    const input = await parseJson(request, createProjectSchema);
    const project = await createProject(input);
    return jsonOk(project, 201);
  } catch (error) {
    return jsonError(error);
  }
}
