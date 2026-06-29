import { jsonError, jsonOk } from "@/lib/api/http-error";
import { isBetaLoungeFeedKey } from "@/lib/beta/lounge-feed-keys";
import { getBetaLoungeUserOrNull } from "@/lib/beta/require-lounge-access";
import {
  BETA_LOUNGE_MIGRATION_HINT,
  formatLoungeDbError,
  getBetaLoungeDbStatus,
} from "@/lib/db/beta-lounge";
import { assertBetaLoungeFeedAccess, fetchBetaLoungeFeed } from "@/lib/db/beta-lounge-chat";

export async function GET(request: Request) {
  try {
    const user = await getBetaLoungeUserOrNull();
    if (!user?.email) {
      return jsonError(request, 403, { code: "beta_required", message: "Active beta membership required" });
    }

    const url = new URL(request.url);
    const channel = url.searchParams.get("channel")?.trim() ?? "general";
    const since = url.searchParams.get("since")?.trim();

    if (!isBetaLoungeFeedKey(channel)) {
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

    await assertBetaLoungeFeedAccess(channel, user.email);
    const messages = await fetchBetaLoungeFeed(channel, since || undefined);
    return jsonOk(request, { channel, messages, setup_required: false });
  } catch (e) {
    return jsonError(request, 503, {
      code: "feed_failed",
      message: formatLoungeDbError(e),
    });
  }
}
