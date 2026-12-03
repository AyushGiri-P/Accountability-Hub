import type {
  ContributionSignal,
  EvidenceStrength,
  NormalizedActivity,
} from "./types";
import { matchActivitiesToTasks } from "./task-matcher";
import type { MatchableTask } from "./types";

export type ContributionAnalysisInput = {
  description: string;
  evidence: { url: string | null; description: string | null }[];
  /** Activities linked to the contributing member (already normalized). */
  memberActivities?: NormalizedActivity[];
  /** The task the contribution is attached to. */
  task?: MatchableTask | null;
};

/**
 * Score how well a contribution is backed by evidence.
 *
 * The signal is advisory: reviewers stay in control, but the suggested status
 * gives them a consistent starting point instead of a blank decision.
 */
export function analyzeContribution(
  input: ContributionAnalysisInput
): ContributionSignal {
  const evidenceCount = input.evidence.length;
  const hasEvidence = evidenceCount > 0;
  const descriptionLength = input.description.trim().length;

  let matchedActivityIds: string[] = [];
  if (input.task && input.memberActivities && input.memberActivities.length > 0) {
    matchedActivityIds = matchActivitiesToTasks(
      input.memberActivities,
      [input.task]
    ).map((match) => match.activityId);
  }

  let score = 0;
  if (hasEvidence) score += 2;
  if (evidenceCount >= 2) score += 1;
  if (matchedActivityIds.length > 0) score += 1;
  if (descriptionLength >= 40) score += 1;

  const strength: EvidenceStrength =
    score >= 4 ? "strong" : score >= 2 ? "partial" : "weak";

  const suggestedReviewStatus =
    strength === "strong"
      ? ("Approved" as const)
      : strength === "weak"
        ? ("Needs Changes" as const)
        : ("Pending" as const);

  return {
    hasEvidence,
    evidenceCount,
    matchedActivityIds,
    strength,
    suggestedReviewStatus,
  };
}
