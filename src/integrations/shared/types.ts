import type { IntegrationProvider } from "@/types";

/** A single unit of work pulled from a provider, before normalisation. */
export type FetchedActivity = {
  externalId: string;
  type: string;
  title: string;
  description?: string | null;
  url?: string | null;
  authorLogin?: string | null;
  occurredAt: string;
  metadata?: Record<string, unknown>;
};

export type FetchActivitiesOptions = {
  /** ISO timestamp — only return activity after this instant. */
  since?: string;
  limit?: number;
  owner?: string;
  repo?: string;
  folderId?: string;
  teamId?: string;
};

/**
 * Common contract every provider client implements. The activities module only
 * talks to integrations through this interface.
 */
export type IntegrationClient = {
  readonly provider: IntegrationProvider;
  /** True when the credentials required by this provider are present. */
  isConfigured(): boolean;
  /** Fetch recent activity. Throws IntegrationNotConfiguredError when unset. */
  fetchActivities(options?: FetchActivitiesOptions): Promise<FetchedActivity[]>;
};
