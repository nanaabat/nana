import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import { markChatFeedRead } from "@/lib/db/chat-social";
import { formatTeamChatDbError } from "@/lib/db/team-chat";

export async function POST(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin?.email) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

  let body: { feed_key?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const feedKey = body.feed_key?.trim();
  if (!feedKey) {
    return jsonError(request, 400, { code: "feed_key_required", message: "feed_key is required" });
  }

  try {
    await markChatFeedRead({
      surface: "team_chat",
      user_email: admin.email,
      feed_key: feedKey,
    });
    return jsonOk(request, { ok: true });
  } catch (e) {
    return jsonError(request, 503, {
      code: "read_failed",
      message: formatTeamChatDbError(e),
    });
  }
}
