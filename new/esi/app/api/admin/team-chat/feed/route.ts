import { jsonError, jsonOk } from "@/lib/api/http-error";
import { isTeamChatFeedKey } from "@/lib/admin/team-chat-channels";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import {
  assertFeedAccess,
  fetchTeamChatFeed,
  formatTeamChatDbError,
  getTeamChatDbStatus,
  listPinnedMessages,
  TEAM_CHAT_MIGRATION_HINT,
} from "@/lib/db/team-chat";

export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "admin_console");
  if (!gate.ok) return gate.response;
  const { admin } = gate;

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
