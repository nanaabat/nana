import { jsonError, jsonOk } from "@/lib/api/http-error";
import { isTeamChatFeedKey } from "@/lib/admin/team-chat-channels";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import { assertFeedAccess, formatTeamChatDbError, toggleTeamChatPin } from "@/lib/db/team-chat";

export async function POST(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin?.email) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

  let body: { channel?: string; message_id?: string; pin?: boolean };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const channel = body.channel?.trim();
  const messageId = body.message_id?.trim();
  if (!channel || !isTeamChatFeedKey(channel) || !messageId) {
    return jsonError(request, 400, { code: "invalid_input", message: "channel and message_id required" });
  }

  try {
    await assertFeedAccess(channel, admin.email);
    await toggleTeamChatPin({
      channel,
      message_id: messageId,
      pinned_by_email: admin.email,
      pin: body.pin !== false,
    });
    return jsonOk(request, { ok: true });
  } catch (e) {
    return jsonError(request, 400, {
      code: "pin_failed",
      message: formatTeamChatDbError(e),
    });
  }
}
