"use client";

import { SubmitButton } from "@/components/shared";
import { Select } from "@/components/ui";
import type { TaskStatus } from "@/types";

export type TaskStatusControlProps = {
  taskId: string;
  status: TaskStatus;
  action: (formData: FormData) => Promise<void>;
};

/**
 * Inline status switcher. Uses a form-only server action so it can live inside
 * a server-rendered task list without any client-side state.
 */
export function TaskStatusControl({
  taskId,
  status,
  action,
}: TaskStatusControlProps) {
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="id" value={taskId} />
      <Select
        name="status"
        defaultValue={status}
        aria-label="Task status"
        className="w-auto py-1.5 text-xs"
      >
        <option value="To Do">To Do</option>
        <option value="In Progress">In Progress</option>
        <option value="Completed">Completed</option>
      </Select>
      <SubmitButton variant="secondary" className="px-3 py-1.5 text-xs">
        Update
      </SubmitButton>
    </form>
  );
}