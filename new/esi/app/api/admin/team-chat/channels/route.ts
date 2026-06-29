import { jsonError, jsonOk } from "@/lib/api/http-error";
import { customTeamChannelKey } from "@/lib/admin/team-chat-channels";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import {
  createTeamCustomChannel,
  formatTeamChatDbError,
  getTeamChatDbStatus,
  listTeamCustomChannels,
  TEAM_CHAT_MIGRATION_HINT,
} from "@/lib/db/team-chat";

export async function GET(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin?.email) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

  try {
    const channels = await listTeamCustomChannels();
    return jsonOk(request, {
      channels: channels.map((c) => ({
        ...c,
        feed_key: customTeamChannelKey(c.slug),
      })),
    });
  } catch (e) {
    return jsonError(request, 503, {
      code: "channels_failed",
      message: formatTeamChatDbError(e),
    });
  }
}

export async function POST(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin?.email) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

  const dbStatus = await getTeamChatDbStatus();
  if (dbStatus !== "ready") {
    return jsonError(request, 503, {
      code: "chat_unavailable",
      message: dbStatus === "unconfigured" ? "Chat storage is not configured." : TEAM_CHAT_MIGRATION_HINT,
    });
  }

  let body: { label?: string; description?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const label = body.label?.trim();
  if (!label) {
    return jsonError(request, 400, { code: "label_required", message: "Channel name required" });
  }

  try {
    const channel = await createTeamCustomChannel({
      label,
      description: body.description,
      created_by_email: admin.email,
    });

    return jsonOk(
      request,
      {
        channel: {
          ...channel,
          feed_key: customTeamChannelKey(channel.slug),
        },
      },
      { status: 201 }
    );
  } catch (e) {
    return jsonError(request, 400, {
      code: "channel_failed",
      message: formatTeamChatDbError(e),
    });
  }
}
