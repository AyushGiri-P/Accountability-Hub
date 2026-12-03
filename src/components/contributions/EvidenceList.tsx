import { ExternalLink } from "lucide-react";

import { Badge } from "@/components/ui";
import type { WorkEvidence } from "@/types";

/** List of proof links attached to a contribution. */
export function EvidenceList({ evidence }: { evidence: WorkEvidence[] }) {
  if (evidence.length === 0) {
    return (
      <p className="text-xs text-slate-500 dark:text-slate-400">
        No evidence attached yet.
      </p>
    );
  }

  return (
    <ul className="space-y-2">
      {evidence.map((item) => (
        <li
          key={item.id}
          className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300"
        >
          <Badge tone="neutral">{item.type}</Badge>
          {item.url ? (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-w-0 items-center gap-1 text-blue-600 hover:underline dark:text-blue-400"
            >
              <span className="truncate">{item.description || item.url}</span>
              <ExternalLink size={12} className="shrink-0" />
            </a>
          ) : (
            <span>{item.description || "Evidence"}</span>
          )}
        </li>
      ))}
    </ul>
  );
}