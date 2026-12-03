import "server-only";

import { IntegrationNotConfiguredError } from "@/lib/utils/errors";
import { env } from "@/lib/utils/env";

import { requestJson, type FetchActivitiesOptions, type FetchedActivity, type IntegrationClient } from "../shared";

type DriveFile = {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
  webViewLink?: string;
  lastModifyingUser?: { displayName?: string };
};

type DriveFileList = { files?: DriveFile[] };

const API_BASE = "https://www.googleapis.com/drive/v3/files";

/** Google Drive v3 client. Enabled with `GOOGLE_DRIVE_API_KEY`. */
export const googleDriveClient: IntegrationClient = {
  provider: "Google Drive",

  isConfigured(): boolean {
    return Boolean(env.GOOGLE_DRIVE_API_KEY);
  },

  async fetchActivities(
    options: FetchActivitiesOptions = {}
  ): Promise<FetchedActivity[]> {
    const apiKey = env.GOOGLE_DRIVE_API_KEY;
    if (!apiKey) {
      throw new IntegrationNotConfiguredError("Google Drive");
    }

    const params = new URLSearchParams({
      pageSize: String(options.limit ?? 30),
      orderBy: "modifiedTime desc",
      fields:
        "files(id,name,mimeType,modifiedTime,webViewLink,lastModifyingUser(displayName))",
      key: apiKey,
    });

    if (options.folderId) {
      params.set("q", `'${options.folderId}' in parents and trashed = false`);
    } else {
      params.set("q", "trashed = false");
    }

    const data = await requestJson<DriveFileList>(`${API_BASE}?${params.toString()}`);

    return (data.files ?? [])
      .filter(
        (file) =>
          !options.since || new Date(file.modifiedTime) >= new Date(options.since)
      )
      .map((file) => ({
        externalId: `${file.id}:${file.modifiedTime}`,
        type: "FileModified",
        title: file.name,
        description: file.mimeType,
        url: file.webViewLink ?? null,
        authorLogin: file.lastModifyingUser?.displayName ?? null,
        occurredAt: file.modifiedTime,
        metadata: { fileId: file.id, mimeType: file.mimeType },
      }));
  },
};
