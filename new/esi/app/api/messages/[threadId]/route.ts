import { after } from "next/server";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { setChainPinned } from "@/lib/db/chain-pins";
import {
  listDmMessages,
  sendDmMessage,
  setDmThreadMemberStatus,
} from "@/lib/db/esi-dms";
import {
  listGroupChainMessages,
  sendGroupChainMessage,
  setGroupChainMemberStatus,
} from "@/lib/db/group-chains";
import { userCanPinChainThread } from "@/lib/db/line-chains";
import { ChatMessageValidationError } from "@/lib/chat/message-security";
import { notifyPlatformDmRecipient } from "@/lib/social/dm-notify";
import { notifyGroupChainRecipients } from "@/lib/social/chain-notify";
import {
  TEAM_CHAIN_THREAD_ID,
  chainKindFromThreadId,
  isChainMemberStatus,
  parseGroupChainThreadId,
} from "@/lib/projects/line-inbox";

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
    if (threadId === TEAM_CHAIN_THREAD_ID || threadId.startsWith("team:")) {
      return jsonOk(request, {
        threadId,
        kind: "team",
        messages: [],
        viewerId: user.id,
        adminHref: "/admin",
        hint: "Open Team Line in Admin",
      });
    }
    if (parseGroupChainThreadId(threadId)) {
      const messages = await listGroupChainMessages(threadId, user.id);
      return jsonOk(request, { threadId, messages, viewerId: user.id });
    }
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
    if (parseGroupChainThreadId(threadId)) {
      const message = await sendGroupChainMessage({
        threadId,
        senderId: user.id,
        body: text,
      });
      after(() => {
        void notifyGroupChainRecipients({ threadId, actorId: user.id });
      });
      return jsonOk(request, { message, notifications_queued: true }, { status: 201 });
    }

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
    if (/forbidden|accept the chain|accept the group/i.test(message)) {
      return jsonError(request, 403, { code: "forbidden", message });
    }
    return jsonError(request, 503, { code: "send_failed", message });
  }
}

export async function PATCH(request: Request, context: RouteContext) {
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

  const action = typeof body.action === "string" ? body.action.trim().toLowerCase() : "";
  try {
    if (action === "pin" || action === "unpin") {
      if (action === "pin") {
        const allowed = await userCanPinChainThread(user.id, threadId);
        if (!allowed) {
          return jsonError(request, 403, {
            code: "forbidden",
            message: "Cannot pin a chain you do not belong to",
          });
        }
      }
      await setChainPinned({ userId: user.id, threadId, pinned: action === "pin" });
      return jsonOk(request, { threadId, pinned: action === "pin" });
    }
    if (action === "accept" || action === "hide") {
      const status = action === "accept" ? "accepted" : "hidden";
      if (!isChainMemberStatus(status)) {
        return jsonError(request, 400, { code: "invalid_action", message: "Invalid action" });
      }
      const kind = chainKindFromThreadId(threadId);
      if (kind === "group") {
        await setGroupChainMemberStatus({ threadId, userId: user.id, status });
      } else if (kind === "direct") {
        await setDmThreadMemberStatus({ threadId, userId: user.id, status });
      } else {
        return jsonError(request, 400, {
          code: "invalid_action",
          message: "This chain cannot be accepted or hidden",
        });
      }
      return jsonOk(request, { threadId, status });
    }
    return jsonError(request, 400, { code: "invalid_action", message: "action required" });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not update chain";
    if (/forbidden/i.test(message)) {
      return jsonError(request, 403, { code: "forbidden", message: "Not a participant" });
    }
    return jsonError(request, 503, { code: "chain_update_failed", message });
  }
}
