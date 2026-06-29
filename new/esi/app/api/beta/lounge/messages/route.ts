import { jsonError, jsonOk } from "@/lib/api/http-error";
import { isChannelId } from "@/lib/beta/lounge-channels";
import { isBetaLoungeKind } from "@/lib/beta/lounge-kinds";
import { getBetaLoungeUserOrNull, isBetaLoungeStaff } from "@/lib/beta/require-lounge-access";
import {
  BETA_LOUNGE_MIGRATION_HINT,
  createBetaLoungeReply,
  createBetaLoungeThread,
  fetchChannelFeed,
  formatLoungeDbError,
  getBetaLoungeDbStatus,
  replyWithDisplayName,
  titleFromMessage,
  threadWithDisplayName,
} from "@/lib/db/beta-lounge";

export async function POST(request: Request) {
  try {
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
    if (!text || text.length < 1) {
      return jsonError(request, 400, { code: "message_required", message: "Message cannot be empty" });
    }

    const isStaff = await isBetaLoungeStaff(user.email);

    if (body.thread_id) {
      const reply = await createBetaLoungeReply({
        thread_id: body.thread_id,
        author_user_id: user.id,
        author_email: user.email,
        body: text,
        is_staff: isStaff,
      });
      return jsonOk(request, { reply: replyWithDisplayName(reply) }, { status: 201 });
    }

    const channel = body.channel?.trim() ?? "general";
    if (!isChannelId(channel) || !isBetaLoungeKind(channel)) {
      return jsonError(request, 400, { code: "invalid_channel", message: "Invalid channel" });
    }

    if (channel === "announcements" && !isStaff) {
      return jsonError(request, 403, { code: "forbidden", message: "Only Esi team can post in #announcements" });
    }

    const thread = await createBetaLoungeThread({
      author_user_id: user.id,
      author_email: user.email,
      kind: channel,
      title: titleFromMessage(text),
      body: text,
    });

    const messages = await fetchChannelFeed(channel);
    return jsonOk(
      request,
      { thread: threadWithDisplayName(thread), messages },
      { status: 201 }
    );
  } catch (e) {
    return jsonError(request, 503, {
      code: "send_failed",
      message: formatLoungeDbError(e),
    });
  }
}
