"use client";

import type { ReactNode } from "react";

import { Button } from "@/components/ui";
import { Card } from "@/components/ui";
import { useDisclosure } from "@/hooks";

export type ExpandableFormProps = {
  title: string;
  description?: string;
  triggerLabel: string;
  children: ReactNode;
};

/**
 * Collapsible card that hides a form until the user asks for it. Keeps busy
 * list pages focused on their data while still making creation one click away.
 */
export function ExpandableForm({
  title,
  description,
  triggerLabel,
  children,
}: ExpandableFormProps) {
  const { isOpen, toggle } = useDisclosure();

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {title}
          </h2>
          {description ? (
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {description}
            </p>
          ) : null}
        </div>

        <Button onClick={toggle} variant={isOpen ? "secondary" : "primary"}>
          {isOpen ? "Cancel" : triggerLabel}
        </Button>
      </div>

      {isOpen ? <div className="mt-6">{children}</div> : null}
    </Card>
  );
}