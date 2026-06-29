import { jsonError, jsonOk } from "@/lib/api/http-error";
import { isTeamChatChannelId } from "@/lib/admin/team-chat-channels";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import { createTeamChatMessage, fetchTeamChatFeed } from "@/lib/db/team-chat";

export async function POST(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin?.email) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

  let body: { channel?: string; message?: string; thread_id?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const text = body.message?.trim();
  if (!text) {
    return jsonError(request, 400, { code: "message_required", message: "Message cannot be empty" });
  }

  const channel = body.channel?.trim() ?? "general";
  if (!isTeamChatChannelId(channel)) {
    return jsonError(request, 400, { code: "invalid_channel", message: "Invalid channel" });
  }

  try {
    const row = await createTeamChatMessage({
      channel,
      author_user_id: admin.id,
      author_email: admin.email,
      body: text,
      parent_id: body.thread_id?.trim() || null,
    });

    const messages = await fetchTeamChatFeed(channel);
    return jsonOk(request, { message: row, messages }, { status: 201 });
  } catch (e) {
    return jsonError(request, 400, {
      code: "send_failed",
      message: e instanceof Error ? e.message : "Send failed",
    });
  }
}
