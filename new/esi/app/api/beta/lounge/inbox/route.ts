import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getBetaLoungeUserOrNull } from "@/lib/beta/require-lounge-access";
import { formatLoungeDbError } from "@/lib/db/beta-lounge";
import { fetchBetaLoungeInbox } from "@/lib/db/beta-lounge-chat";

export async function GET(request: Request) {
  const user = await getBetaLoungeUserOrNull();
  if (!user?.email) {
    return jsonError(request, 403, { code: "beta_required", message: "Active beta membership required" });
  }

  try {
    const items = await fetchBetaLoungeInbox(user.email);
    return jsonOk(request, { items });
  } catch (e) {
    return jsonError(request, 503, {
      code: "inbox_failed",
      message: formatLoungeDbError(e),
    });
  }
}
