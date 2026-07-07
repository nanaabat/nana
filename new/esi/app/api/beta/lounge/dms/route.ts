import { jsonError, jsonOk } from "@/lib/api/http-error";
import { dmFeedKey } from "@/lib/beta/lounge-feed-keys";
import { getBetaLoungeUserOrNull } from "@/lib/beta/require-lounge-access";
import { formatLoungeDbError } from "@/lib/db/beta-lounge";
import {
  getOrCreateBetaDmThread,
  listBetaDmThreadsForUser,
} from "@/lib/db/beta-lounge-chat";

export async function GET(request: Request) {
  const user = await getBetaLoungeUserOrNull();
  if (!user?.email) {
    return jsonError(request, 403, { code: "beta_required", message: "Active beta membership required" });
  }

  try {
    const threads = await listBetaDmThreadsForUser(user.email);
    return jsonOk(request, { threads });
  } catch (e) {
    return jsonError(request, 503, {
      code: "dms_failed",
      message: formatLoungeDbError(e),
    });
  }
}

export async function POST(request: Request) {
  const user = await getBetaLoungeUserOrNull();
  if (!user?.email) {
    return jsonError(request, 403, { code: "beta_required", message: "Active beta membership required" });
  }

  let body: { peer_email?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const peer = body.peer_email?.trim();
  if (!peer) {
    return jsonError(request, 400, { code: "peer_required", message: "peer_email required" });
  }

  try {
    const thread = await getOrCreateBetaDmThread(user.email, peer);
    return jsonOk(request, {
      thread: {
        ...thread,
        feed_key: dmFeedKey(thread.id),
      },
    });
  } catch (e) {
    return jsonError(request, 400, {
      code: "dm_failed",
      message: formatLoungeDbError(e),
    });
  }
}
