"use client";

import { useEffect } from "react";

import { Button } from "@/components/ui";
import { Card } from "@/components/ui";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[dashboard] render error:", error);
  }, [error]);

  return (
    <Card className="mx-auto max-w-xl text-center">
      <h2 className="text-lg font-bold text-slate-900 dark:text-white">
        This page could not be loaded
      </h2>
      <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
        The workspace data could not be read. Run `npm run db:deploy` to create
        the local SQLite database, then try again.
      </p>
      <div className="mt-6 flex justify-center">
        <Button onClick={reset}>Try again</Button>
      </div>
    </Card>
  );
}