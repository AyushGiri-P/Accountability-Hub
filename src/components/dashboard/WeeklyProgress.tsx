import { Clock } from "lucide-react";

import { Card, CardDescription, CardTitle } from "@/components/ui";
import type { WeeklyProgressPoint } from "@/types";

export function WeeklyProgress({ data }: { data: WeeklyProgressPoint[] }) {
  return (
    <Card>
      <CardTitle>Weekly Progress</CardTitle>
      <CardDescription>Your daily completion rate.</CardDescription>

      <div className="mt-8 space-y-5">
        {data.map((day) => (
          <div key={day.day} className="flex items-center gap-3">
            <span className="w-8 text-xs text-slate-500 dark:text-slate-400">
              {day.day}
            </span>

            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-blue-600 transition-all"
                style={{ width: `${day.progress}%` }}
              />
            </div>

            <span className="w-9 text-right text-xs font-medium text-slate-600 dark:text-slate-300">
              {day.progress}%
            </span>
          </div>
        ))}
      </div>

      <div className="mt-8 rounded-xl bg-blue-50 p-4 dark:bg-blue-500/10">
        <div className="flex items-center gap-2 text-blue-700 dark:text-blue-400">
          <Clock size={18} />
          <span className="text-sm font-semibold">Stay consistent!</span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-blue-600 dark:text-blue-300">
          Every small action brings you closer to your goals.
        </p>
      </div>
    </Card>
  );
}
