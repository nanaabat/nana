import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import {
  listSocialNotificationsForUser,
  markSocialNotificationsRead,
} from "@/lib/db/ii1-notifications";
import { applyActivityTargetFaces, loadActivityTargetFaces } from "@/lib/social/activity-target-faces";

export const maxDuration = 60;

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }
  try {
    const url = new URL(request.url);
    const limitRaw = url.searchParams.get("limit");
    const limit = limitRaw ? Number(limitRaw) : 40;
    const notifications = await listSocialNotificationsForUser(user.id, limit);
    const faces = await loadActivityTargetFaces(notifications).catch(() => new Map());
    return jsonOk(request, { notifications: applyActivityTargetFaces(notifications, faces) });
  } catch (e) {
    return jsonError(request, 503, {
      code: "notifications_failed",
      message: e instanceof Error ? e.message : "Could not load notifications",
    });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  let body: Record<string, unknown> = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const ids = Array.isArray(body.ids)
    ? body.ids.filter((id): id is string => typeof id === "string" && id.trim().length > 0)
    : undefined;

  try {
    await markSocialNotificationsRead(user.id, ids);
    return jsonOk(request, { ok: true });
  } catch (e) {
    return jsonError(request, 503, {
      code: "notifications_mark_failed",
      message: e instanceof Error ? e.message : "Could not mark notifications read",
    });
  }
}
