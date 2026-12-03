import type { ActionState } from "@/types/actions";

/** Renders the success/error message carried by a server-action result. */
export function ActionFeedback({ state }: { state: ActionState }) {
  if (state.status === "idle" || !state.message) {
    return null;
  }

  const isError = state.status === "error";

  return (
    <p
      role="status"
      className={
        isError
          ? "rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-400"
          : "rounded-xl bg-green-50 px-3 py-2 text-sm text-green-700 dark:bg-green-500/10 dark:text-green-400"
      }
    >
      {state.message}
    </p>
  );
}
