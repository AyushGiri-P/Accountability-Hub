"use client";

import { Bell, LogOut, Moon, Sun } from "lucide-react";

import { Button } from "@/components/ui";
import { logoutAction } from "@/modules/auth/auth.actions";
import type { Member } from "@/types/domain";

import { useTheme } from "./ThemeProvider";

export function Header({ user }: { user: Member }) {
  const { theme, toggleTheme } = useTheme();
  const initial = user.name.trim().charAt(0).toUpperCase() || "?";

  return (
    <header className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-5 dark:border-slate-800 dark:bg-slate-950">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          Accountability Hub
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Welcome back, {user.name.split(" ")[0]}! Let&apos;s make today count.
        </p>
        <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400">
          {user.role}
        </p>
      </div>

      <div className="flex items-center gap-3">
        <button
          aria-label="Notifications"
          className="rounded-xl border border-slate-200 p-2.5 text-slate-600 dark:border-slate-700 dark:text-slate-300"
        >
          <Bell size={19} />
        </button>

        <button
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="rounded-xl border border-slate-200 p-2.5 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          {theme === "light" ? <Moon size={19} /> : <Sun size={19} />}
        </button>

        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-700 dark:bg-blue-500/20 dark:text-blue-300">
          {initial}
        </div>

        <form action={logoutAction}>
          <Button variant="ghost" type="submit" aria-label="Sign out">
            <LogOut size={18} />
            <span className="hidden sm:inline">Sign out</span>
          </Button>
        </form>
      </div>
    </header>
  );
}
