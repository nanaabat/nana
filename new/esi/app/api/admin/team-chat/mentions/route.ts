import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import { listMentionsForUser, mentionInboxLabel } from "@/lib/db/chat-social";
import { formatTeamChatDbError } from "@/lib/db/team-chat";

export async function GET(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin?.email) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

  try {
    const items = await listMentionsForUser("team_chat", admin.email);
    return jsonOk(request, {
      items: items.map((item) => ({
        ...item,
        channel_label: mentionInboxLabel("team_chat", item.feed_key),
      })),
    });
  } catch (e) {
    return jsonError(request, 503, {
      code: "mentions_failed",
      message: formatTeamChatDbError(e),
    });
  }
}
