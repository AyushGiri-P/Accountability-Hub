import type { NormalizedActivity, RawActivityInput } from "./types";
import { classifyWork } from "./work-classifier";

function toIsoDate(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

/**
 * Reduce any provider-shaped activity to the canonical
 * {@link NormalizedActivity} shape used by the rest of the intelligence engine.
 */
export function normalizeActivity(raw: RawActivityInput): NormalizedActivity {
  const description = raw.description ?? "";

  // Flatten any extra metadata into the searchable text so provider-specific
  // fields (labels, branch names, file paths) still contribute to matching.
  const metadataText = raw.metadata
    ? Object.values(raw.metadata)
        .flatMap((value) => {
          if (Array.isArray(value)) return value.map(String);
          if (value === null || value === undefined) return [];
          if (typeof value === "object") return [JSON.stringify(value)];
          return [String(value)];
        })
        .join(" ")
    : "";

  const text = [raw.title, description, raw.type, metadataText]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return {
    source: raw.source,
    externalId: raw.externalId,
    type: raw.type,
    category: classifyWork({
      type: raw.type,
      title: raw.title,
      description,
    }),
    title: raw.title,
    text,
    url: raw.url ?? null,
    authorLogin: raw.authorLogin ?? null,
    occurredAt: toIsoDate(raw.occurredAt),
  };
}
