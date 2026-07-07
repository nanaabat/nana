import { jsonError, jsonOk } from "@/lib/api/http-error";
import { dmFeedKey } from "@/lib/admin/team-chat-channels";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import {
  formatTeamChatDbError,
  getOrCreateDmThread,
  listDmThreadsForUser,
} from "@/lib/db/team-chat";

export async function GET(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin?.email) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

  try {
    const threads = await listDmThreadsForUser(admin.email);
    return jsonOk(request, { threads });
  } catch (e) {
    return jsonError(request, 503, {
      code: "dms_failed",
      message: formatTeamChatDbError(e),
    });
  }
}

export async function POST(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin?.email) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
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
    const thread = await getOrCreateDmThread(admin.email, peer);
    return jsonOk(request, {
      thread: {
        ...thread,
        feed_key: dmFeedKey(thread.id),
      },
    });
  } catch (e) {
    return jsonError(request, 400, {
      code: "dm_failed",
      message: formatTeamChatDbError(e),
    });
  }
}
