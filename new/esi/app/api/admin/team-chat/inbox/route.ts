import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import { fetchTeamChatInbox, formatTeamChatDbError } from "@/lib/db/team-chat";

export async function GET(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin?.email) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

  try {
    const items = await fetchTeamChatInbox(admin.email);
    return jsonOk(request, { items });
  } catch (e) {
    return jsonError(request, 503, {
      code: "inbox_failed",
      message: formatTeamChatDbError(e),
    });
  }
}
