/**
 * Wording for activity-feed entries (pure, client-safe).
 *
 * The database stores structured facts (who, what, which task, which project);
 * the sentence the user reads is built here so the copy can change without a
 * data migration.
 */

import type { ProjectActivityEntry } from "@/types/domain";

export type ActivityDescription = {
  /** "You" for the viewer's own events, otherwise the actor's name. */
  actor: string;
  /** Sentence fragment that follows the actor: "updated task progress for Atlas". */
  text: string;
  /** Optional second line with extra context. */
  detail: string | null;
};

const FALLBACK_PROJECT = "a project";

function quoted(title: string | null): string {
  return title ? `“${title}”` : "a task";
}

export function describeActivity(
  entry: ProjectActivityEntry,
  viewerId?: string | null
): ActivityDescription {
  const actor =
    viewerId && entry.actorId === viewerId ? "You" : entry.actorName || "Someone";
  const project = entry.projectName ?? FALLBACK_PROJECT;
  const title = entry.targetTitle;

  let text: string;
  let detail = entry.detail;

  switch (entry.action) {
    case "project.create":
      text = `created project ${project}`;
      break;
    case "project.update":
      text = `updated project ${project}`;
      break;
    case "project.delete":
      text = `deleted project ${project}`;
      break;
    case "project.member_add":
      text = `added ${title ?? "a member"} to ${project}`;
      break;
    case "project.member_remove":
      text = `removed ${title ?? "a member"} from ${project}`;
      break;
    case "task.create":
      text = `created task ${quoted(title)} for ${project}`;
      break;
    case "task.update":
      text = `edited task ${quoted(title)} for ${project}`;
      break;
    case "task.assign":
      text = `changed the assignee of ${quoted(title)} for ${project}`;
      break;
    case "task.status_update":
      text = `updated task progress for ${project}`;
      detail = [quoted(title), entry.detail].filter(Boolean).join(": ");
      break;
    case "task.delete":
      text = `deleted task ${quoted(title)} from ${project}`;
      break;
    case "contribution.create":
      text = `submitted a contribution on ${quoted(title)} for ${project}`;
      break;
    case "contribution.review":
      text = `reviewed a contribution on ${quoted(title)} for ${project}`;
      break;
    case "contribution.evidence_add":
      text = `added evidence to a contribution on ${quoted(title)} for ${project}`;
      break;
    case "contribution.delete":
      text = `deleted a contribution on ${quoted(title)} from ${project}`;
      break;
    default:
      text = `made a change in ${project}`;
  }

  return { actor, text, detail: detail || null };
}
