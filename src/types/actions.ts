/** Result shape returned by every server action to the client. */
export type ActionState = {
  status: "idle" | "success" | "error";
  message?: string;
  fields?: Record<string, string[]>;
};

export const idleActionState: ActionState = { status: "idle" };
