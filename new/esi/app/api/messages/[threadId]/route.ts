import { after } from "next/server";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { listDmMessages, sendDmMessage } from "@/lib/db/esi-dms";
import { ChatMessageValidationError } from "@/lib/chat/message-security";
import { notifyPlatformDmRecipient } from "@/lib/social/dm-notify";

export const maxDuration = 60;

type RouteContext = { params: Promise<{ threadId: string }> };

export async function GET(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in required" });
  }
  const { threadId } = await context.params;
  if (!threadId?.trim()) {
    return jsonError(request, 400, { code: "thread_required", message: "threadId required" });
  }

  try {
    const messages = await listDmMessages(threadId, user.id);
    return jsonOk(request, { threadId, messages, viewerId: user.id });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not load thread";
    if (/forbidden/i.test(message)) {
      return jsonError(request, 403, { code: "forbidden", message: "Not a participant" });
    }
    return jsonError(request, 503, { code: "thread_failed", message });
  }
}

export async function POST(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in required" });
  }
  const { threadId } = await context.params;
  if (!threadId?.trim()) {
    return jsonError(request, 400, { code: "thread_required", message: "threadId required" });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const text = typeof body.body === "string" ? body.body : "";

  try {
    const message = await sendDmMessage({
      threadId,
      senderId: user.id,
      body: text,
    });

    after(async () => {
      try {
        await notifyPlatformDmRecipient({
          threadId,
          senderId: user.id,
          body: message.body,
        });
      } catch (err) {
        console.error("[messages] background notify failed", err);
      }
    });

    return jsonOk(request, { message, notifications_queued: true }, { status: 201 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not send";
    if (e instanceof ChatMessageValidationError) {
      return jsonError(request, 400, { code: "invalid_message", message });
    }
    if (/forbidden/i.test(message)) {
      return jsonError(request, 403, { code: "forbidden", message: "Not a participant" });
    }
    return jsonError(request, 503, { code: "send_failed", message });
  }
}
