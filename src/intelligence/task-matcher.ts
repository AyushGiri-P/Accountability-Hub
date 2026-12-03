import type {
  ActivityTaskMatch,
  MatchableTask,
  NormalizedActivity,
} from "./types";

const STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "from",
  "this",
  "that",
  "into",
  "over",
  "your",
  "our",
  "was",
  "were",
  "are",
  "add",
  "added",
  "update",
  "updated",
  "new",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 2 && !STOPWORDS.has(token));
}

/**
 * Similarity between an activity and a task, expressed as the share of the
 * task's keywords that the activity mentions (0–1).
 */
export function scoreTaskMatch(
  activityText: string,
  task: MatchableTask
): number {
  const activityTokens = new Set(tokenize(activityText));
  const taskTokens = new Set(tokenize(`${task.title} ${task.description}`));

  if (activityTokens.size === 0 || taskTokens.size === 0) {
    return 0;
  }

  let shared = 0;
  for (const token of taskTokens) {
    if (activityTokens.has(token)) shared += 1;
  }

  return shared / taskTokens.size;
}

/**
 * Match each normalized activity to its best-fitting task. Activities that do
 * not clear the threshold are left unmatched so they never inflate metrics.
 */
export function matchActivitiesToTasks(
  activities: NormalizedActivity[],
  tasks: MatchableTask[],
  threshold = 0.2
): ActivityTaskMatch[] {
  const matches: ActivityTaskMatch[] = [];

  for (const activity of activities) {
    let best: ActivityTaskMatch | null = null;

    for (const task of tasks) {
      const score = Number(scoreTaskMatch(activity.text, task).toFixed(3));
      if (score >= threshold && (best === null || score > best.score)) {
        best = { activityId: activity.externalId, taskId: task.id, score };
      }
    }

    if (best) matches.push(best);
  }

  return matches;
}
