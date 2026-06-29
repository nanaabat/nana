import { jsonError, jsonOk } from "@/lib/api/http-error";
import { isTeamChatFeedKey } from "@/lib/admin/team-chat-channels";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import {
  assertFeedAccess,
  fetchTeamChatFeed,
  formatTeamChatDbError,
  getTeamChatDbStatus,
  listPinnedMessages,
  TEAM_CHAT_MIGRATION_HINT,
} from "@/lib/db/team-chat";

export async function GET(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin?.email) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

  const url = new URL(request.url);
  const channel = url.searchParams.get("channel")?.trim() ?? "general";
  const since = url.searchParams.get("since")?.trim();

  if (!isTeamChatFeedKey(channel)) {
    return jsonError(request, 400, { code: "invalid_channel", message: "Invalid channel" });
  }

  try {
    const dbStatus = await getTeamChatDbStatus();
    if (dbStatus !== "ready") {
      return jsonOk(request, {
        channel,
        messages: [],
        pinned: [],
        setup_required: true,
        setup_message:
          dbStatus === "unconfigured"
            ? "Chat storage is not configured on this server."
            : TEAM_CHAT_MIGRATION_HINT,
      });
    }

    await assertFeedAccess(channel, admin.email);
    const messages = await fetchTeamChatFeed(channel, since || undefined);
    const pinned = since ? [] : await listPinnedMessages(channel);

    return jsonOk(request, { channel, messages, pinned, setup_required: false });
  } catch (e) {
    return jsonError(request, 503, {
      code: "feed_failed",
      message: formatTeamChatDbError(e),
    });
  }
}
