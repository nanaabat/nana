import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getBetaLoungeUserOrNull } from "@/lib/beta/require-lounge-access";
import { formatLoungeDbError } from "@/lib/db/beta-lounge";
import { listMentionsForUser, mentionInboxLabel } from "@/lib/db/chat-social";

export async function GET(request: Request) {
  const user = await getBetaLoungeUserOrNull();
  if (!user?.email) {
    return jsonError(request, 403, { code: "beta_required", message: "Active beta membership required" });
  }

  try {
    const items = await listMentionsForUser("beta_lounge", user.email);
    return jsonOk(request, {
      items: items.map((item) => ({
        ...item,
        channel_label: mentionInboxLabel("beta_lounge", item.feed_key),
      })),
    });
  } catch (e) {
    return jsonError(request, 503, {
      code: "mentions_failed",
      message: formatLoungeDbError(e),
    });
  }
}
