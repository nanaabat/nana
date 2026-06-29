import { jsonError, jsonOk } from "@/lib/api/http-error";
import { isChannelId } from "@/lib/beta/lounge-channels";
import { isBetaLoungeKind } from "@/lib/beta/lounge-kinds";
import { getBetaLoungeUserOrNull } from "@/lib/beta/require-lounge-access";
import {
  BETA_LOUNGE_MIGRATION_HINT,
  fetchChannelFeed,
  formatLoungeDbError,
  getBetaLoungeDbStatus,
} from "@/lib/db/beta-lounge";

export async function GET(request: Request) {
  try {
    const user = await getBetaLoungeUserOrNull();
    if (!user) {
      return jsonError(request, 403, { code: "beta_required", message: "Active beta membership required" });
    }

    const url = new URL(request.url);
    const channel = url.searchParams.get("channel")?.trim() ?? "general";
    const since = url.searchParams.get("since")?.trim();

    if (!isChannelId(channel) || !isBetaLoungeKind(channel)) {
      return jsonError(request, 400, { code: "invalid_channel", message: "Invalid channel" });
    }

    const dbStatus = await getBetaLoungeDbStatus();
    if (dbStatus !== "ready") {
      return jsonOk(request, {
        channel,
        messages: [],
        setup_required: true,
        setup_message:
          dbStatus === "unconfigured"
            ? "Chat storage is not configured on this server."
            : BETA_LOUNGE_MIGRATION_HINT,
      });
    }

    const messages = await fetchChannelFeed(channel, since || undefined);
    return jsonOk(request, { channel, messages, setup_required: false });
  } catch (e) {
    return jsonError(request, 503, {
      code: "feed_failed",
      message: formatLoungeDbError(e),
    });
  }
}
