import "server-only";

import { IntegrationNotConfiguredError } from "@/lib/utils/errors";
import { env } from "@/lib/utils/env";

import { requestJson, type FetchActivitiesOptions, type FetchedActivity, type IntegrationClient } from "../shared";

type GithubEvent = {
  id: string;
  type: string;
  created_at: string;
  actor?: { login?: string };
  repo?: { name?: string };
  payload?: {
    action?: string;
    ref?: string;
    ref_type?: string;
    commits?: { sha: string; message: string }[];
    pull_request?: { title?: string; number?: number };
    issue?: { title?: string; number?: number };
    [key: string]: unknown;
  };
};

const API_BASE = "https://api.github.com";

function describeEvent(event: GithubEvent): string {
  const payload = event.payload;
  switch (event.type) {
    case "PushEvent": {
      const commits = payload?.commits ?? [];
      const first = commits[0]?.message?.split("\n")[0];
      return first ?? `Pushed ${commits.length} commit(s) to ${payload?.ref ?? "a branch"}`;
    }
    case "PullRequestEvent":
      return `${payload?.pull_request?.title ?? "Pull request"} (#${payload?.pull_request?.number ?? "?"}) ${payload?.action ?? "updated"}`;
    case "IssuesEvent":
      return `${payload?.issue?.title ?? "Issue"} (#${payload?.issue?.number ?? "?"}) ${payload?.action ?? "updated"}`;
    case "CreateEvent":
      return `Created ${payload?.ref_type ?? "resource"} ${payload?.ref ?? ""}`.trim();
    default:
      return event.type.replace(/Event$/, "");
  }
}

/** GitHub REST client. Enabled with `GITHUB_TOKEN`. */
export const githubClient: IntegrationClient = {
  provider: "GitHub",

  isConfigured(): boolean {
    return Boolean(env.GITHUB_TOKEN);
  },

  async fetchActivities(
    options: FetchActivitiesOptions = {}
  ): Promise<FetchedActivity[]> {
    const token = env.GITHUB_TOKEN;
    if (!token) {
      throw new IntegrationNotConfiguredError("GitHub");
    }

    const limit = options.limit ?? 30;
    const url =
      options.owner && options.repo
        ? `${API_BASE}/repos/${options.owner}/${options.repo}/events?per_page=${limit}`
        : `${API_BASE}/user/events?per_page=${limit}`;

    const events = await requestJson<GithubEvent[]>(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "accountability-hub",
      },
    });

    return events
      .filter(
        (event) =>
          !options.since || new Date(event.created_at) >= new Date(options.since)
      )
      .map((event) => ({
        externalId: event.id,
        type: event.type,
        title: describeEvent(event),
        description: event.repo?.name ? `Repository: ${event.repo.name}` : null,
        url: null,
        authorLogin: event.actor?.login ?? null,
        occurredAt: event.created_at,
        metadata: {
          repo: event.repo?.name ?? null,
          ref: event.payload?.ref ?? null,
        },
      }));
  },
};
