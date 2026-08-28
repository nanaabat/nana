import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { getOrCreateDmThreadByHandle } from "@/lib/db/esi-dms";
import { listLineChainsForUser } from "@/lib/db/line-chains";
import { ChatMessageValidationError } from "@/lib/chat/message-security";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in to view messages" });
  }
  try {
    const threads = await listLineChainsForUser(user.id);
    return jsonOk(request, { threads });
  } catch (e) {
    return jsonError(request, 503, {
      code: "messages_failed",
      message: e instanceof Error ? e.message : "Could not load messages",
    });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in to message" });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const handle =
    typeof body.handle === "string"
      ? body.handle.replace(/^@/, "").trim()
      : typeof body.peerHandle === "string"
        ? body.peerHandle.replace(/^@/, "").trim()
        : "";

  if (!handle) {
    return jsonError(request, 400, {
      code: "handle_required",
      message: "handle required",
    });
  }

  try {
    const { threadId, peerUserId } = await getOrCreateDmThreadByHandle(user.id, handle);
    return jsonOk(request, { threadId, peerUserId, handle }, { status: 201 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not start conversation";
    if (e instanceof ChatMessageValidationError) {
      return jsonError(request, 400, { code: "invalid_message", message });
    }
    if (/not found/i.test(message)) {
      return jsonError(request, 404, { code: "not_found", message });
    }
    if (/yourself/i.test(message)) {
      return jsonError(request, 400, { code: "self_message", message });
    }
    return jsonError(request, 503, { code: "dm_failed", message });
  }
}
