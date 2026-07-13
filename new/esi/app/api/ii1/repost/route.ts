import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { listRepostedIds, setRepost } from "@/lib/db/ii1-reposts";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }
  try {
    const reposted = await listRepostedIds(user.id);
    return jsonOk(request, { reposted });
  } catch (e) {
    return jsonError(request, 503, {
      code: "repost_list_failed",
      message: e instanceof Error ? e.message : "Could not load reposts",
    });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in to repost" });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const targetId = typeof body.targetId === "string" ? body.targetId.trim() : "";
  const on = body.on === true || body.on === false ? body.on : true;

  if (!targetId) {
    return jsonError(request, 400, {
      code: "invalid_body",
      message: "Need targetId",
    });
  }

  // Demo / synthetic ids cannot be reposted into the graph
  if (targetId.startsWith("ii1-demo-") || targetId.startsWith("repost:")) {
    return jsonError(request, 400, {
      code: "invalid_target",
      message: "Cannot repost this item",
    });
  }

  try {
    const result = await setRepost(user.id, targetId, on);
    return jsonOk(request, { targetId, ...result });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not repost";
    if (/own post|not public|not found/i.test(message)) {
      return jsonError(request, 400, { code: "repost_rejected", message });
    }
    return jsonError(request, 503, { code: "repost_failed", message });
  }
}
