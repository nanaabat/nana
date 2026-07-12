import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import { listMentionsForUser, mentionInboxLabel } from "@/lib/db/chat-social";
import { formatTeamChatDbError } from "@/lib/db/team-chat";

export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "admin_console");
  if (!gate.ok) return gate.response;
  const { admin } = gate;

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
