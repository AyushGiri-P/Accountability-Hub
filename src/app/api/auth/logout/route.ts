import { destroySession } from "@/lib/auth";
import { jsonError, jsonOk } from "@/lib/api/http";

export async function POST(): Promise<Response> {
  try {
    await destroySession();
    return jsonOk({ signedOut: true });
  } catch (error) {
    return jsonError(error);
  }
}
