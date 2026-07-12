import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getBetaLoungeUserOrNull } from "@/lib/beta/require-lounge-access";
import { formatLoungeDbError } from "@/lib/db/beta-lounge";
import {
  fetchBetaLoungeRoster,
  toPublicBetaLoungeRoster,
} from "@/lib/db/beta-lounge-chat";

export async function GET(request: Request) {
  const user = await getBetaLoungeUserOrNull();
  if (!user?.email) {
    return jsonError(request, 403, { code: "beta_required", message: "Active beta membership required" });
  }

  try {
    const roster = await fetchBetaLoungeRoster(user.email);
    return jsonOk(request, toPublicBetaLoungeRoster(roster));
  } catch (e) {
    return jsonError(request, 503, {
      code: "members_failed",
      message: formatLoungeDbError(e),
    });
  }
}
