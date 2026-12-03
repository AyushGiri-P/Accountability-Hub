import { createSession } from "@/lib/auth";
import { jsonError, jsonOk, parseJson } from "@/lib/api/http";
import { registerSchema } from "@/lib/validations";
import { registerUser } from "@/modules/auth";
import type { Member } from "@/types/domain";

export async function POST(request: Request): Promise<Response> {
  try {
    const input = await parseJson(request, registerSchema);
    const { user } = await registerUser(input);
    await createSession(user.id);
    return jsonOk<Member>(user, 201);
  } catch (error) {
    return jsonError(error);
  }
}
