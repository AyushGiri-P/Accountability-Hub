import "server-only";

import { IntegrationNotConfiguredError } from "@/lib/utils/errors";
import { env } from "@/lib/utils/env";

import { requestJson, type FetchActivitiesOptions, type FetchedActivity, type IntegrationClient } from "../shared";

type FigmaProjectList = { projects?: { id: string; name: string }[] };
type FigmaFileList = {
  files?: { key: string; name: string; last_modified: string; thumbnail_url?: string }[];
};

const API_BASE = "https://api.figma.com/v1";

/** Figma client. Enabled with `FIGMA_ACCESS_TOKEN` plus a team id per sync. */
export const figmaClient: IntegrationClient = {
  provider: "Figma",

  isConfigured(): boolean {
    return Boolean(env.FIGMA_ACCESS_TOKEN);
  },

  async fetchActivities(
    options: FetchActivitiesOptions = {}
  ): Promise<FetchedActivity[]> {
    const token = env.FIGMA_ACCESS_TOKEN;
    if (!token) {
      throw new IntegrationNotConfiguredError("Figma");
    }
    if (!options.teamId) {
      throw new Error("A Figma teamId is required to fetch activities.");
    }

    const headers = { "X-Figma-Token": token };
    const projects = await requestJson<FigmaProjectList>(
      `${API_BASE}/teams/${options.teamId}/projects`,
      { headers }
    );

    const limit = options.limit ?? 30;
    const activities: FetchedActivity[] = [];

    for (const project of (projects.projects ?? []).slice(0, 5)) {
      const files = await requestJson<FigmaFileList>(
        `${API_BASE}/projects/${project.id}/files`,
        { headers }
      );

      for (const file of files.files ?? []) {
        if (options.since && new Date(file.last_modified) < new Date(options.since)) {
          continue;
        }

        activities.push({
          externalId: `${file.key}:${file.last_modified}`,
          type: "FigmaFileUpdate",
          title: file.name,
          description: project.name,
          url: `https://www.figma.com/file/${file.key}`,
          authorLogin: null,
          occurredAt: file.last_modified,
          metadata: { fileKey: file.key, projectId: project.id },
        });

        if (activities.length >= limit) return activities;
      }
    }

    return activities;
  },
};
