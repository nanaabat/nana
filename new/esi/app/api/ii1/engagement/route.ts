import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { listLikedIds, listSavedIds, setLiked, setSaved } from "@/lib/db/ii1-engagement";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }
  try {
    const [saved, liked] = await Promise.all([listSavedIds(user.id), listLikedIds(user.id)]);
    return jsonOk(request, { saved, liked });
  } catch (e) {
    return jsonError(request, 503, {
      code: "engagement_failed",
      message: e instanceof Error ? e.message : "Could not load engagement",
    });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in to continue" });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const targetId = typeof body.targetId === "string" ? body.targetId.trim() : "";
  const kind = body.kind === "like" ? "like" : body.kind === "save" ? "save" : null;
  const on = body.on === true || body.on === false ? body.on : null;

  if (!targetId || !kind || on == null) {
    return jsonError(request, 400, {
      code: "invalid_body",
      message: "Need targetId, kind (like|save), and on (boolean)",
    });
  }

  try {
    if (kind === "like") await setLiked(user.id, targetId, on);
    else await setSaved(user.id, targetId, on);
    return jsonOk(request, { targetId, kind, on });
  } catch (e) {
    return jsonError(request, 503, {
      code: "engagement_write_failed",
      message: e instanceof Error ? e.message : "Could not update",
    });
  }
}
