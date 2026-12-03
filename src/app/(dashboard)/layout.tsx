import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";

import { Header, Sidebar } from "@/components/layout";
import { requireUser } from "@/lib/auth";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <Suspense fallback={<SidebarSkeleton />}>
        <Sidebar />
      </Suspense>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <Suspense fallback={<HeaderSkeleton />}>
          <HeaderSlot />
        </Suspense>

        <main className="flex-1 px-6 py-8">
          <div className="mx-auto w-full max-w-6xl space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}

async function HeaderSlot() {
  await connection();
  const user = await requireUser();
  return <Header user={user} />;
}

function HeaderSkeleton() {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-5 dark:border-slate-800 dark:bg-slate-950">
      <div className="space-y-2">
        <div className="h-5 w-48 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
        <div className="h-3 w-64 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
      </div>
      <div className="h-10 w-24 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
    </div>
  );
}

function SidebarSkeleton() {
  return (
    <aside className="min-h-screen w-64 shrink-0 border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950" />
  );
}