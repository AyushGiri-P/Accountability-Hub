import { AlertTriangle, ShieldCheck } from "lucide-react";

import { Card } from "@/components/ui";
import type { FairnessReport } from "@/types";

export function FairnessMonitor({ reports }: { reports: FairnessReport[] }) {
  if (reports.length === 0) {
    return (
      <Card>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          Contribution Fairness
        </h2>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          No projects found. Create a project to start tracking contributions.
        </p>
      </Card>
    );
  }

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          Contribution Fairness
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Monitor verified contributions across your projects.
        </p>
      </div>

      {reports.map(({ project, fairness }) => (
        <Card key={project.id}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {project.name}
              </h3>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {fairness.members.length} team members {" · "} Minimum target:{" "}
                {fairness.minimumContributionPercent.toFixed(1)}%
              </p>
            </div>

            {fairness.belowMinimum.length === 0 ? (
              <span className="flex items-center gap-2 rounded-lg bg-green-50 px-3 py-2 text-xs font-semibold text-green-700 dark:bg-green-500/10 dark:text-green-400">
                <ShieldCheck size={16} />
                All members meet target
              </span>
            ) : (
              <span className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
                <AlertTriangle size={16} />
                {fairness.belowMinimum.length} below target
              </span>
            )}
          </div>

          <div className="mt-6 space-y-6">
            {fairness.members.map((item) => {
              const target = fairness.minimumContributionPercent;
              const progress =
                target > 0
                  ? Math.min((item.contributionPercent / target) * 100, 100)
                  : 0;

              return (
                <div key={item.member.id}>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-800 dark:text-white">
                        {item.member.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {item.verifiedPoints} of {fairness.totalEffortPoints}{" "}
                        effort points verified
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {item.contributionPercent.toFixed(1)}%
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Target: {target.toFixed(1)}%
                      </p>
                    </div>
                  </div>

                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all ${
                        item.meetsMinimum ? "bg-green-500" : "bg-amber-500"
                      }`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>

                  <p
                    className={`mt-2 text-xs font-medium ${
                      item.meetsMinimum
                        ? "text-green-600 dark:text-green-400"
                        : "text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    {item.meetsMinimum
                      ? "Minimum contribution achieved"
                      : "Needs more verified contributions"}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="mt-6 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="flex justify-between text-sm">
              <span className="text-slate-500 dark:text-slate-400">
                Overall verified effort
              </span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {fairness.totalVerifiedPoints} / {fairness.totalEffortPoints}
              </span>
            </div>
          </div>
        </Card>
      ))}
    </section>
  );
}
