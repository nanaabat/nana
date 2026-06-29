import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getBetaLoungeUserOrNull } from "@/lib/beta/require-lounge-access";
import { formatLoungeDbError } from "@/lib/db/beta-lounge";
import { getBetaLoungeUnreadSummary } from "@/lib/db/chat-unread";

export async function GET(request: Request) {
  const user = await getBetaLoungeUserOrNull();
  if (!user?.email) {
    return jsonError(request, 403, { code: "beta_required", message: "Active beta membership required" });
  }

  try {
    const unread = await getBetaLoungeUnreadSummary(user.email);
    return jsonOk(request, { unread });
  } catch (e) {
    return jsonError(request, 503, {
      code: "unread_failed",
      message: formatLoungeDbError(e),
    });
  }
}
