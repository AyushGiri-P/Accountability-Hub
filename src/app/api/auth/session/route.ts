import { getCurrentUser } from "@/lib/auth";
import { jsonError, jsonOk } from "@/lib/api/http";
import type { Member } from "@/types/domain";

export async function GET(): Promise<Response> {
  try {
    const user: Member | null = await getCurrentUser();
    return jsonOk({ user });
  } catch (error) {
    return jsonError(error);
  }
}
