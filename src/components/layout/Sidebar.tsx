"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  ChartNoAxesCombined,
  CheckSquare,
  FolderKanban,
  History,
  LayoutDashboard,
  Target,
  Users,
} from "lucide-react";

import { cn } from "@/lib/utils/cn";

const navigation = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Projects", href: "/projects", icon: FolderKanban },
  { name: "Tasks", href: "/tasks", icon: CheckSquare },
  { name: "Contributions", href: "/contributions", icon: BookOpen },
  { name: "Students", href: "/students", icon: Users },
  { name: "Analytics", href: "/analytics", icon: ChartNoAxesCombined },
  { name: "History", href: "/history", icon: History },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex min-h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-white px-4 py-6 dark:border-slate-800 dark:bg-slate-950">
      <div className="mb-10 flex items-center gap-3 px-2">
        <div className="rounded-xl bg-blue-600 p-2 text-white">
          <Target size={24} />
        </div>
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">
            Accountability
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">Hub</p>
        </div>
      </div>

      <nav className="flex-1 space-y-2">
        <p className="mb-4 px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Workspace
        </p>

        {navigation.map((item) => {
          const Icon = item.icon;
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.name}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors",
                active
                  ? "bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400"
                  : "text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-900"
              )}
            >
              <Icon size={19} />
              {item.name}
            </Link>
          );
        })}
      </nav>

      <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-900">
        <p className="text-sm font-semibold text-slate-800 dark:text-white">
          Stay consistent.
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Small steps lead to big results.
        </p>
      </div>
    </aside>
  );
}
