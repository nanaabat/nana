import { jsonError, jsonOk } from "@/lib/api/http-error";
import { isTeamChatChannelId } from "@/lib/admin/team-chat-channels";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import { fetchTeamChatFeed } from "@/lib/db/team-chat";

export async function GET(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin?.email) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

  const url = new URL(request.url);
  const channel = url.searchParams.get("channel")?.trim() ?? "general";
  const since = url.searchParams.get("since")?.trim();

  if (!isTeamChatChannelId(channel)) {
    return jsonError(request, 400, { code: "invalid_channel", message: "Invalid channel" });
  }

  try {
    const messages = await fetchTeamChatFeed(channel, since || undefined);
    return jsonOk(request, { channel, messages });
  } catch (e) {
    return jsonError(request, 500, {
      code: "feed_failed",
      message: e instanceof Error ? e.message : "Could not load team chat",
    });
  }
}
