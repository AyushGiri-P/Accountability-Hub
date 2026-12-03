import { CheckSquare } from "lucide-react";

import { Card, CardDescription, CardTitle } from "@/components/ui";
import type { DashboardAnalytics } from "@/types";

export function Commitments({
  analytics,
}: {
  analytics: DashboardAnalytics;
}) {
  const { commitments, commitmentsCompleted, commitmentsTotal } = analytics;

  return (
    <Card className="xl:col-span-2">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <CardTitle>Today&apos;s Commitments</CardTitle>
          <CardDescription>Make every commitment count.</CardDescription>
        </div>

        <span className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
          {commitmentsCompleted} / {commitmentsTotal} completed
        </span>
      </div>

      {commitments.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Nothing is due today. Assign a task with today&apos;s due date to see it
          here.
        </p>
      ) : (
        <div className="space-y-4">
          {commitments.map((task) => (
            <div
              key={task.id}
              className="flex items-center gap-3 rounded-xl border border-slate-100 p-4 dark:border-slate-800"
            >
              <CheckSquare
                size={20}
                className={
                  task.done ? "text-blue-600" : "text-slate-300 dark:text-slate-600"
                }
              />
              <div className="min-w-0 flex-1">
                <p
                  className={`text-sm font-medium ${
                    task.done
                      ? "text-slate-400 line-through"
                      : "text-slate-800 dark:text-white"
                  }`}
                >
                  {task.title}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {task.detail}
                </p>
              </div>
              <span
                className={`text-xs font-medium ${
                  task.done ? "text-blue-600" : "text-slate-400"
                }`}
              >
                {task.done ? "Completed" : "Pending"}
              </span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
