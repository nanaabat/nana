import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import { fetchTeamChatRoster, formatTeamChatDbError } from "@/lib/db/team-chat";

export async function GET(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin?.email) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

  try {
    const roster = await fetchTeamChatRoster(admin.email);
    return jsonOk(request, { roster });
  } catch (e) {
    return jsonError(request, 503, {
      code: "roster_failed",
      message: formatTeamChatDbError(e),
    });
  }
}
