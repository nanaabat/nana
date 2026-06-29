import { jsonError, jsonOk } from "@/lib/api/http-error";
import { customChannelKey } from "@/lib/beta/lounge-feed-keys";
import { getBetaLoungeUserOrNull } from "@/lib/beta/require-lounge-access";
import {
  BETA_LOUNGE_MIGRATION_HINT,
  formatLoungeDbError,
  getBetaLoungeDbStatus,
} from "@/lib/db/beta-lounge";
import { createBetaCustomChannel, listBetaCustomChannels } from "@/lib/db/beta-lounge-chat";

export async function GET(request: Request) {
  try {
    const user = await getBetaLoungeUserOrNull();
    if (!user) {
      return jsonError(request, 403, { code: "beta_required", message: "Active beta membership required" });
    }

    const channels = await listBetaCustomChannels();
    return jsonOk(request, {
      channels: channels.map((c) => ({
        ...c,
        feed_key: customChannelKey(c.slug),
      })),
    });
  } catch (e) {
    return jsonError(request, 503, {
      code: "channels_failed",
      message: formatLoungeDbError(e),
    });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getBetaLoungeUserOrNull();
    if (!user?.email) {
      return jsonError(request, 403, { code: "beta_required", message: "Active beta membership required" });
    }

    const dbStatus = await getBetaLoungeDbStatus();
    if (dbStatus !== "ready") {
      return jsonError(request, 503, {
        code: "lounge_unavailable",
        message: dbStatus === "unconfigured" ? "Chat storage is not configured." : BETA_LOUNGE_MIGRATION_HINT,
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

    const channel = await createBetaCustomChannel({
      label,
      description: body.description,
      created_by_email: user.email,
    });

    return jsonOk(
      request,
      {
        channel: {
          ...channel,
          feed_key: customChannelKey(channel.slug),
        },
      },
      { status: 201 }
    );
  } catch (e) {
    return jsonError(request, 400, {
      code: "channel_failed",
      message: formatLoungeDbError(e),
    });
  }
}
