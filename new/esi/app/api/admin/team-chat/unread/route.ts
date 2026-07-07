import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import { getTeamChatUnreadSummary } from "@/lib/db/chat-unread";
import { formatTeamChatDbError } from "@/lib/db/team-chat";

export async function GET(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin?.email) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

  try {
    const unread = await getTeamChatUnreadSummary(admin.email);
    return jsonOk(request, { unread });
  } catch (e) {
    return jsonError(request, 503, {
      code: "unread_failed",
      message: formatTeamChatDbError(e),
    });
  }
}
