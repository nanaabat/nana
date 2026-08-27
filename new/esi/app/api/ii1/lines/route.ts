import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import {
  createShippedLine,
  listFriendsActiveLines,
  listShippedLinesForUser,
  listVisibleLineFeed,
} from "@/lib/db/ii1-lines";
import {
  isIi1LineExpiryMode,
  isIi1LineVisibility,
} from "@/lib/ii1/shipped-lines";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in required" });
  }

  const url = new URL(request.url);
  const scope = url.searchParams.get("scope") ?? "mine";
  const includeInactive = url.searchParams.get("includeInactive") === "1";
  const limitRaw = Number(url.searchParams.get("limit") ?? "60");
  const limit = Number.isFinite(limitRaw) ? limitRaw : 60;

  try {
    if (scope === "feed") {
      const lines = await listVisibleLineFeed(user.id, limit);
      return jsonOk(request, { lines, scope: "feed" });
    }
    if (scope === "friends") {
      const lines = await listFriendsActiveLines(user.id);
      return jsonOk(request, { lines, scope: "friends" });
    }
    const lines = await listShippedLinesForUser({
      userId: user.id,
      viewerUserId: user.id,
      includeInactive,
    });
    return jsonOk(request, { lines, scope: "mine" });
  } catch (e) {
    return jsonError(request, 503, {
      code: "lines_failed",
      message: e instanceof Error ? e.message : "Could not load Lines",
    });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in to ship a Line" });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const text = typeof body.body === "string" ? body.body : "";
  const expiryMode = body.expiryMode;
  const visibility = body.visibility;

  if (!isIi1LineExpiryMode(expiryMode)) {
    return jsonError(request, 400, {
      code: "invalid_expiry",
      message: "expiryMode must be 24h or until_archived",
    });
  }
  if (visibility != null && !isIi1LineVisibility(visibility)) {
    return jsonError(request, 400, {
      code: "invalid_visibility",
      message: "visibility must be public or followers",
    });
  }

  try {
    const line = await createShippedLine({
      userId: user.id,
      body: text,
      expiryMode,
      visibility: isIi1LineVisibility(visibility) ? visibility : "public",
    });
    return jsonOk(request, { line }, { status: 201 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not ship Line";
    if (/empty|too long/i.test(message)) {
      return jsonError(request, 400, { code: "invalid_line", message });
    }
    if (/migrated/i.test(message)) {
      return jsonError(request, 503, { code: "lines_unavailable", message });
    }
    return jsonError(request, 503, { code: "ship_failed", message });
  }
}
