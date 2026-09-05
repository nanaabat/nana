import { after } from "next/server";
import { isTeamChatChannelId, type TeamChatFeedKey } from "@/lib/admin/team-chat-channels";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { adminHasCapability } from "@/lib/auth/require-capability";
import { getCurrentUser } from "@/lib/auth/session";
import { isBetaEngineerUser } from "@/lib/beta/membership";
import { setChainPinned } from "@/lib/db/chain-pins";
import {
  listDmMessages,
  sendDmMessage,
  setDmThreadMemberStatus,
} from "@/lib/db/esi-dms";
import { markIi1ChainRead } from "@/lib/db/ii1-chain-read";
import {
  listGroupChainMessages,
  sendGroupChainMessage,
  setGroupChainMemberStatus,
} from "@/lib/db/group-chains";
import { userCanPinChainThread } from "@/lib/db/line-chains";
import {
  createBetaLoungeFeedMessage,
  fetchBetaLoungeFeed,
} from "@/lib/db/beta-lounge-chat";
import { createTeamChatMessage, fetchTeamChatFeed } from "@/lib/db/team-chat";
import { ChatMessageValidationError } from "@/lib/chat/message-security";
import { notifyPlatformDmRecipient } from "@/lib/social/dm-notify";
import { notifyGroupChainRecipients } from "@/lib/social/chain-notify";
import {
  chainKindFromThreadId,
  isChainMemberStatus,
  parseGroupChainThreadId,
  parseLoungeChainThreadId,
  parseTeamChainThreadId,
} from "@/lib/projects/line-inbox";
import { parseChainReply } from "@/lib/projects/chain-reply";

export const maxDuration = 60;

type RouteContext = { params: Promise<{ threadId: string }> };

type ChainApiMessage = {
  id: string;
  senderId: string;
  senderDisplayName?: string;
  senderHandle?: string;
  body: string;
  createdAt: string;
  replyToMessageId?: string | null;
};

function mapFeedToChainMessages(
  rows: Array<{
    id: string;
    author_user_id?: string;
    author_email?: string;
    author_name?: string;
    body: string;
    created_at: string;
  }>,
): ChainApiMessage[] {
  return rows.map((m) => {
    const reply = parseChainReply(m.body);
    return {
      id: m.id,
      senderId: String(m.author_user_id || m.author_email || ""),
      senderDisplayName: m.author_name,
      body: m.body,
      createdAt: m.created_at,
      replyToMessageId: reply?.messageId || null,
    };
  });
}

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
    const loungeKind = parseLoungeChainThreadId(threadId);
    if (loungeKind) {
      const email = String(user.email || "").trim().toLowerCase();
      if (!(await isBetaEngineerUser(user.id, email))) {
        return jsonError(request, 403, { code: "forbidden", message: "Lounge access required" });
      }
      const feedKey = loungeKind === "announcements" ? "announcements" : loungeKind;
      const feed = await fetchBetaLoungeFeed(feedKey);
      return jsonOk(request, {
        threadId,
        kind: loungeKind === "announcements" ? "beta" : "lounge",
        messages: mapFeedToChainMessages(feed),
        viewerId: user.id,
      });
    }

    const teamChannel = parseTeamChainThreadId(threadId);
    if (teamChannel) {
      const email = String(user.email || "").trim().toLowerCase();
      if (!(await adminHasCapability(email, "admin_console"))) {
        return jsonError(request, 403, { code: "forbidden", message: "Team Line is admin-only" });
      }
      const feedKey: TeamChatFeedKey = isTeamChatChannelId(teamChannel)
        ? teamChannel
        : "general";
      const feed = await fetchTeamChatFeed(feedKey);
      return jsonOk(request, {
        threadId,
        kind: "team",
        messages: mapFeedToChainMessages(feed),
        viewerId: user.id,
        ownership: "admin_console",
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
  const email = String(user.email || "").trim().toLowerCase();

  try {
    const loungeKind = parseLoungeChainThreadId(threadId);
    if (loungeKind) {
      if (!(await isBetaEngineerUser(user.id, email))) {
        return jsonError(request, 403, { code: "forbidden", message: "Lounge access required" });
      }
      const feedKey = loungeKind === "announcements" ? "announcements" : loungeKind;
      const created = await createBetaLoungeFeedMessage({
        feed_key: feedKey,
        author_user_id: user.id,
        author_email: email,
        body: text,
        is_staff: false,
      });
      return jsonOk(
        request,
        {
          message: {
            id: created.id,
            senderId: user.id,
            body: text,
            createdAt: new Date().toISOString(),
          },
        },
        { status: 201 },
      );
    }

    const teamChannel = parseTeamChainThreadId(threadId);
    if (teamChannel) {
      if (!(await adminHasCapability(email, "admin_console"))) {
        return jsonError(request, 403, { code: "forbidden", message: "Team Line is admin-only" });
      }
      const feedKey: TeamChatFeedKey = isTeamChatChannelId(teamChannel)
        ? teamChannel
        : "general";
      const row = await createTeamChatMessage({
        channel: feedKey,
        author_user_id: user.id,
        author_email: email,
        body: text,
      });
      return jsonOk(
        request,
        {
          message: {
            id: row.id,
            senderId: user.id,
            body: row.body,
            createdAt: row.created_at,
          },
        },
        { status: 201 },
      );
    }

    if (parseGroupChainThreadId(threadId)) {
      const reply = parseChainReply(text);
      const message = await sendGroupChainMessage({
        threadId,
        senderId: user.id,
        body: text,
        replyToMessageId: reply?.messageId || null,
      });
      after(() => {
        void notifyGroupChainRecipients({ threadId, actorId: user.id });
      });
      return jsonOk(request, { message, notifications_queued: true }, { status: 201 });
    }

    const reply = parseChainReply(text);
    const message = await sendDmMessage({
      threadId,
      senderId: user.id,
      body: text,
      replyToMessageId: reply?.messageId || null,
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
    if (action === "mark_read" || action === "read") {
      const readAt =
        typeof body.readAt === "string" && body.readAt.trim()
          ? body.readAt.trim()
          : new Date().toISOString();
      const stamped = await markIi1ChainRead({
        userId: user.id,
        threadId,
        readAt,
      });
      return jsonOk(request, { threadId, readAt: stamped });
    }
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
