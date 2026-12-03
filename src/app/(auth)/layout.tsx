import type { ReactNode } from "react";
import { Target } from "lucide-react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-100 via-white to-blue-50 px-4 py-12 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-3">
          <div className="rounded-xl bg-blue-600 p-2 text-white">
            <Target size={24} />
          </div>
          <div>
            <p className="text-lg font-bold text-slate-900 dark:text-white">
              Accountability Hub
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Verify the work, not just the promises.
            </p>
          </div>
        </div>
        {children}
      </div>
    </main>
  );
}