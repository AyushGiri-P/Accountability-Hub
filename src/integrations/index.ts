import "server-only";

import type { IntegrationProvider } from "@/types";

import { figmaClient } from "./figma/client";
import { githubClient } from "./github/client";
import { googleDriveClient } from "./google-drive/client";
import type { IntegrationClient } from "./shared";

export const integrationClients: Record<IntegrationProvider, IntegrationClient> = {
  GitHub: githubClient,
  "Google Drive": googleDriveClient,
  Figma: figmaClient,
};

/** Look up a provider client by its UI label. */
export function getIntegrationClient(
  provider: IntegrationProvider
): IntegrationClient {
  return integrationClients[provider];
}

/** Providers whose credentials are currently configured. */
export function configuredProviders(): IntegrationProvider[] {
  return (Object.keys(integrationClients) as IntegrationProvider[]).filter(
    (provider) => integrationClients[provider].isConfigured()
  );
}

export { figmaClient, githubClient, googleDriveClient };
export type {
  FetchActivitiesOptions,
  FetchedActivity,
  IntegrationClient,
} from "./shared";
