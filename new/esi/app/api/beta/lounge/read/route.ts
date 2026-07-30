import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getBetaLoungeUserOrNull } from "@/lib/beta/require-lounge-access";
import { formatLoungeDbError } from "@/lib/db/beta-lounge";
import { markChatFeedRead } from "@/lib/db/chat-social";

export async function POST(request: Request) {
  const user = await getBetaLoungeUserOrNull();
  if (!user?.email) {
    return jsonError(request, 403, { code: "beta_required", message: "Active beta membership required" });
  }

  let body: { feed_key?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const feedKey = body.feed_key?.trim();
  if (!feedKey) {
    return jsonError(request, 400, { code: "feed_key_required", message: "feed_key is required" });
  }

  try {
    await markChatFeedRead({
      surface: "beta_lounge",
      user_email: user.email,
      feed_key: feedKey,
    });
    return jsonOk(request, { ok: true });
  } catch (e) {
    return jsonError(request, 503, {
      code: "read_failed",
      message: formatLoungeDbError(e),
    });
  }
}
