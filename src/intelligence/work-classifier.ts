import type { WorkCategory } from "./types";

/**
 * Keyword → category rules.
 *
 * The lists are intentionally broad and lower-cased; `classifyWork` scores each
 * category by how many of its keywords appear in the activity text and returns
 * the best match.
 */
const CATEGORY_KEYWORDS: Record<Exclude<WorkCategory, "Other">, string[]> = {
  Implementation: [
    "commit",
    "push",
    "merge",
    "pull request",
    "pr",
    "code",
    "implement",
    "feature",
    "bug",
    "fix",
    "refactor",
    "test",
    "build",
    "release",
  ],
  Design: [
    "design",
    "mockup",
    "wireframe",
    "prototype",
    "figma",
    "frame",
    "component library",
    "ui",
    "ux",
    "style",
    "icon",
  ],
  Documentation: [
    "doc",
    "document",
    "readme",
    "spec",
    "wiki",
    "note",
    "guide",
    "report",
    "write-up",
  ],
  Review: [
    "review",
    "comment",
    "feedback",
    "approve",
    "request changes",
    "verify",
    "audit",
  ],
  Planning: [
    "plan",
    "roadmap",
    "backlog",
    "sprint",
    "milestone",
    "schedule",
    "estimate",
    "ticket",
    "issue",
  ],
  Research: [
    "research",
    "explore",
    "investigate",
    "spike",
    "benchmark",
    "compare",
    "analysis",
  ],
};

export type ClassifiableActivity = {
  type: string;
  title: string;
  description?: string | null;
};

/** Classify an activity into a {@link WorkCategory} using keyword scoring. */
export function classifyWork(activity: ClassifiableActivity): WorkCategory {
  const haystack = `${activity.type} ${activity.title} ${
    activity.description ?? ""
  }`.toLowerCase();

  let best: WorkCategory = "Other";
  let bestScore = 0;

  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    const score = keywords.reduce(
      (total, keyword) => (haystack.includes(keyword) ? total + 1 : total),
      0
    );
    if (score > bestScore) {
      bestScore = score;
      best = category as WorkCategory;
    }
  }

  return best;
}

export { CATEGORY_KEYWORDS };
