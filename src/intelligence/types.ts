import type { ActivitySource } from "@/types";

/** Coarse bucket describing what kind of work an activity represents. */
export type WorkCategory =
  | "Implementation"
  | "Design"
  | "Documentation"
  | "Review"
  | "Planning"
  | "Research"
  | "Other";

/**
 * Provider-neutral activity shape.
 *
 * Every integration (GitHub, Google Drive, Figma, …) is reduced to this shape
 * before it reaches the intelligence engine, so the matchers and classifiers
 * never depend on a provider's payload structure.
 */
export type NormalizedActivity = {
  source: ActivitySource;
  externalId: string;
  type: string;
  category: WorkCategory;
  title: string;
  /** Free text used for keyword matching (title + description + metadata). */
  text: string;
  url: string | null;
  authorLogin: string | null;
  occurredAt: string;
};

/** Raw, still provider-shaped input accepted by the normalizer. */
export type RawActivityInput = {
  source: ActivitySource;
  externalId: string;
  type: string;
  title: string;
  description?: string | null;
  url?: string | null;
  authorLogin?: string | null;
  occurredAt: string | Date;
  metadata?: Record<string, unknown>;
};

export type MatchableTask = {
  id: string;
  title: string;
  description: string;
};

export type ActivityTaskMatch = {
  activityId: string;
  taskId: string;
  /** 0–1 similarity score derived from token overlap. */
  score: number;
};

export type EvidenceStrength = "strong" | "partial" | "weak";

export type ContributionSignal = {
  hasEvidence: boolean;
  evidenceCount: number;
  matchedActivityIds: string[];
  strength: EvidenceStrength;
  suggestedReviewStatus: "Approved" | "Pending" | "Needs Changes";
};
