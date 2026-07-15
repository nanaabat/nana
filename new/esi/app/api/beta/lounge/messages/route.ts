import { assertSameOrigin } from "@/lib/api/assert-same-origin";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { isBetaLoungeFeedKey } from "@/lib/beta/lounge-feed-keys";
import { isBetaLoungeKind } from "@/lib/beta/lounge-kinds";
import { getBetaLoungeUserOrNull, isBetaLoungeStaff } from "@/lib/beta/require-lounge-access";
import { ChatMessageValidationError } from "@/lib/chat/message-security";
import { assertChatRateLimit, ChatRateLimitError } from "@/lib/chat/rate-limit";
import {
  BETA_LOUNGE_MIGRATION_HINT,
  formatLoungeDbError,
  getBetaLoungeDbStatus,
  titleFromMessage,
} from "@/lib/db/beta-lounge";
import { createBetaLoungeFeedMessage, fetchBetaLoungeFeed } from "@/lib/db/beta-lounge-chat";

export async function POST(request: Request) {
  try {
    const originBlock = assertSameOrigin(request);
    if (originBlock) return originBlock;

    const user = await getBetaLoungeUserOrNull();
    if (!user?.email) {
      return jsonError(request, 403, { code: "beta_required", message: "Active beta membership required" });
    }

    const dbStatus = await getBetaLoungeDbStatus();
    if (dbStatus !== "ready") {
      return jsonError(request, 503, {
        code: "lounge_unavailable",
        message:
          dbStatus === "unconfigured"
            ? "Chat storage is not configured (SUPABASE_SERVICE_ROLE_KEY missing on server)."
            : BETA_LOUNGE_MIGRATION_HINT,
      });
    }

    let body: { channel?: string; message?: string; thread_id?: string };
    try {
      body = await request.json();
    } catch {
      return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
    }

    const text = body.message?.trim();
    if (!text) {
      return jsonError(request, 400, { code: "message_required", message: "Message cannot be empty" });
    }

    const isStaff = await isBetaLoungeStaff(user.email);
    const channel = body.channel?.trim() ?? "general";

    if (!isBetaLoungeFeedKey(channel)) {
      return jsonError(request, 400, { code: "invalid_channel", message: "Invalid channel" });
    }

    if (isBetaLoungeKind(channel) && channel === "announcements" && !isStaff) {
      return jsonError(request, 403, { code: "forbidden", message: "Only Esi team can post in #announcements" });
    }

    assertChatRateLimit(`beta-lounge:${user.id}`);

    await createBetaLoungeFeedMessage({
      feed_key: channel,
      author_user_id: user.id,
      author_email: user.email,
      body: text,
      is_staff: isStaff,
      parent_id: body.thread_id ?? null,
      title: body.thread_id ? undefined : titleFromMessage(text),
    });

    const messages = await fetchBetaLoungeFeed(channel);
    return jsonOk(request, { messages }, { status: 201 });
  } catch (e) {
    if (e instanceof ChatMessageValidationError) {
      return jsonError(request, 400, { code: "invalid_message", message: e.message });
    }
    if (e instanceof ChatRateLimitError) {
      return jsonError(request, 429, { code: "rate_limited", message: e.message });
    }
    return jsonError(request, 503, {
      code: "send_failed",
      message: formatLoungeDbError(e),
    });
  }
}
