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
import {
  createBetaLoungeFeedMessage,
  fetchBetaLoungeFeed,
  updateBetaLoungeFeedMessage,
} from "@/lib/db/beta-lounge-chat";
import {
  INSTAGRAM_MEDIA_MAX_PER_POST,
  validateInstagramMediaBatch,
} from "@/lib/media/instagram-limits";

export const maxDuration = 60;

type MediaPayload = {
  storage_path?: string;
  content_type?: string;
  byte_size?: number;
  original_filename?: string | null;
};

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

    let body: {
      channel?: string;
      message?: string;
      thread_id?: string;
      media?: MediaPayload[];
    };
    try {
      body = await request.json();
    } catch {
      return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
    }

    const text = body.message?.trim() ?? "";
    const mediaRaw = Array.isArray(body.media) ? body.media.slice(0, INSTAGRAM_MEDIA_MAX_PER_POST) : [];
    const media = mediaRaw
      .map((item) => ({
        storage_path: String(item.storage_path ?? "").trim(),
        content_type: String(item.content_type ?? "").trim(),
        byte_size: Number(item.byte_size ?? 0),
        original_filename: item.original_filename ? String(item.original_filename) : null,
      }))
      .filter((item) => item.storage_path);

    if (!text && media.length === 0) {
      return jsonError(request, 400, { code: "message_required", message: "Message cannot be empty" });
    }

    if (media.length) {
      const batch = validateInstagramMediaBatch(
        media.map((m) => ({ contentType: m.content_type, byteSize: m.byte_size })),
      );
      if (!batch.ok) {
        return jsonError(request, 400, { code: "invalid_media", message: batch.message });
      }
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
      title: body.thread_id ? undefined : titleFromMessage(text, media.length > 0),
      media,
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
    const message = e instanceof Error ? e.message : String(e);
    if (
      /must be \d+ MB|Invalid media|Uploaded media|media path|At most \d+ images/i.test(message)
    ) {
      return jsonError(request, 400, { code: "invalid_media", message });
    }
    return jsonError(request, 503, {
      code: "send_failed",
      message: formatLoungeDbError(e),
    });
  }
}

/** PATCH /api/beta/lounge/messages — edit your own message body. */
export async function PATCH(request: Request) {
  try {
    const originBlock = assertSameOrigin(request);
    if (originBlock) return originBlock;

    const user = await getBetaLoungeUserOrNull();
    if (!user?.email) {
      return jsonError(request, 403, { code: "beta_required", message: "Active beta membership required" });
    }

    let body: { channel?: string; message_id?: string; message?: string };
    try {
      body = await request.json();
    } catch {
      return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
    }

    const channel = body.channel?.trim() ?? "";
    const messageId = body.message_id?.trim() ?? "";
    const text = body.message?.trim() ?? "";
    if (!channel || !isBetaLoungeFeedKey(channel)) {
      return jsonError(request, 400, { code: "invalid_channel", message: "Invalid channel" });
    }
    if (!messageId) {
      return jsonError(request, 400, { code: "message_required", message: "message_id is required" });
    }
    if (!text) {
      return jsonError(request, 400, { code: "message_required", message: "Message cannot be empty" });
    }

    assertChatRateLimit(`beta-lounge-edit:${user.id}`);

    await updateBetaLoungeFeedMessage({
      feed_key: channel,
      message_id: messageId,
      author_user_id: user.id,
      author_email: user.email,
      body: text,
    });

    const messages = await fetchBetaLoungeFeed(channel);
    return jsonOk(request, { messages });
  } catch (e) {
    if (e instanceof ChatMessageValidationError) {
      return jsonError(request, 400, { code: "invalid_message", message: e.message });
    }
    if (e instanceof ChatRateLimitError) {
      return jsonError(request, 429, { code: "rate_limited", message: e.message });
    }
    const message = e instanceof Error ? e.message : String(e);
    if (/not found|only edit your own|Cannot edit/i.test(message)) {
      return jsonError(request, 403, { code: "forbidden", message });
    }
    return jsonError(request, 503, {
      code: "edit_failed",
      message: formatLoungeDbError(e),
    });
  }
}
