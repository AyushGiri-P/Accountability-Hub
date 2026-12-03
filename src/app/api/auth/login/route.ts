import { createSession } from "@/lib/auth";
import { jsonError, jsonOk, parseJson } from "@/lib/api/http";
import { loginSchema } from "@/lib/validations";
import { authenticateUser } from "@/modules/auth";
import type { Member } from "@/types/domain";

export async function POST(request: Request): Promise<Response> {
  try {
    const input = await parseJson(request, loginSchema);
    const { user } = await authenticateUser(input);
    await createSession(user.id);
    return jsonOk<Member>(user);
  } catch (error) {
    return jsonError(error);
  }
}
