import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import {
  createShippedLine,
  listFriendsActiveLines,
  listLineChain,
  listLinesRepostedByUser,
  listShippedLinesForUser,
  listVisibleLineFeed,
  listWorldsTrendingLines,
} from "@/lib/db/ii1-lines";
import {
  II1_LINE_COMPOSE_LABEL,
  isIi1LineExpiryMode,
  isIi1LineUserVisibility,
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
  const since = (url.searchParams.get("since") ?? "").trim() || null;

  try {
    if (scope === "one") {
      const lineId = (url.searchParams.get("id") ?? url.searchParams.get("lineId") ?? "").trim();
      if (!lineId) {
        return jsonError(request, 400, {
          code: "invalid_line",
          message: "id required for one scope",
        });
      }
      const { getShippedLineById } = await import("@/lib/db/ii1-lines");
      const line = await getShippedLineById(lineId);
      if (!line) {
        return jsonError(request, 404, { code: "not_found", message: "Line not found" });
      }
      return jsonOk(request, { line, scope: "one" });
    }
    if (scope === "feed") {
      const lines = await listVisibleLineFeed(user.id, limit);
      const tip = since
        ? lines.filter((l) => {
            const t = Date.parse(l.createdAt || "");
            const s = Date.parse(since);
            return !Number.isNaN(t) && !Number.isNaN(s) && t > s;
          })
        : lines;
      return jsonOk(request, {
        lines: since ? tip : lines,
        scope: "feed",
        peek: Boolean(since),
      });
    }
    if (scope === "worlds") {
      const lines = await listWorldsTrendingLines(user.id, limit);
      return jsonOk(request, { lines, scope: "worlds" });
    }
    if (scope === "friends") {
      const lines = await listFriendsActiveLines(user.id, limit, {
        since,
        chronological: Boolean(since),
      });
      return jsonOk(request, {
        lines,
        scope: "friends",
        peek: Boolean(since),
      });
    }
    if (scope === "chain") {
      const lineId = (url.searchParams.get("lineId") ?? "").trim();
      if (!lineId) {
        return jsonError(request, 400, {
          code: "invalid_line",
          message: "lineId required for chain scope",
        });
      }
      const chain = await listLineChain({ lineId, viewerUserId: user.id, limit });
      if (!chain) {
        return jsonError(request, 404, { code: "not_found", message: "Line not found" });
      }
      return jsonOk(request, {
        scope: "chain",
        root: chain.root,
        replies: chain.replies,
      });
    }
    if (scope === "reposts") {
      const lines = await listLinesRepostedByUser(user.id, limit);
      return jsonOk(request, { lines, scope: "reposts" });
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
    return jsonError(request, 401, { code: "unauthorized", message: `Sign in to ${II1_LINE_COMPOSE_LABEL.toLowerCase()}` });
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
  const addOnToLineId =
    typeof body.addOnToLineId === "string" ? body.addOnToLineId.trim() : null;
  const replyToLineId =
    typeof body.replyToLineId === "string" ? body.replyToLineId.trim() : null;
  const forkFromLineId =
    typeof body.forkFromLineId === "string" ? body.forkFromLineId.trim() : null;
  const quoteToLineId =
    typeof body.quoteToLineId === "string" ? body.quoteToLineId.trim() : null;

  if (addOnToLineId) {
    try {
      const line = await createShippedLine({
        userId: user.id,
        body: text,
        addOnToLineId,
      });
      return jsonOk(request, { line }, { status: 201 });
    } catch (e) {
      const message = e instanceof Error ? e.message : "Could not add on";
      if (/empty|too long/i.test(message)) {
        return jsonError(request, 400, { code: "invalid_line", message });
      }
      if (/only the author/i.test(message)) {
        return jsonError(request, 403, { code: "addon_forbidden", message });
      }
      if (/not found|no longer active|not migrated/i.test(message)) {
        return jsonError(request, 400, { code: "invalid_addon", message });
      }
      return jsonError(request, 503, { code: "addon_failed", message });
    }
  }

  if (replyToLineId) {
    try {
      const line = await createShippedLine({
        userId: user.id,
        body: text,
        replyToLineId,
      });
      return jsonOk(request, { line }, { status: 201 });
    } catch (e) {
      const message = e instanceof Error ? e.message : "Could not seal";
      if (/empty|too long/i.test(message)) {
        return jsonError(request, 400, { code: "invalid_line", message });
      }
      if (/not found|no longer active|not migrated/i.test(message)) {
        return jsonError(request, 400, { code: "invalid_reply", message });
      }
      return jsonError(request, 503, { code: "seal_failed", message });
    }
  }

  if (forkFromLineId) {
    if (!isIi1LineExpiryMode(expiryMode)) {
      return jsonError(request, 400, {
        code: "invalid_expiry",
        message: "expiryMode must be 24h or until_archived",
      });
    }
    try {
      const line = await createShippedLine({
        userId: user.id,
        body: text,
        expiryMode,
        visibility: isIi1LineUserVisibility(visibility) ? visibility : "public",
        forkFromLineId,
      });
      return jsonOk(request, { line }, { status: 201 });
    } catch (e) {
      const message = e instanceof Error ? e.message : "Could not fork Line";
      if (/empty|too long/i.test(message)) {
        return jsonError(request, 400, { code: "invalid_line", message });
      }
      if (/not found|no longer active|not migrated/i.test(message)) {
        return jsonError(request, 400, { code: "invalid_fork", message });
      }
      return jsonError(request, 503, { code: "fork_failed", message });
    }
  }

  if (quoteToLineId) {
    if (!isIi1LineExpiryMode(expiryMode)) {
      return jsonError(request, 400, {
        code: "invalid_expiry",
        message: "expiryMode must be 24h or until_archived",
      });
    }
    try {
      const line = await createShippedLine({
        userId: user.id,
        body: text,
        expiryMode,
        visibility: isIi1LineUserVisibility(visibility) ? visibility : "public",
        quoteToLineId,
      });
      return jsonOk(request, { line }, { status: 201 });
    } catch (e) {
      const message = e instanceof Error ? e.message : "Could not quote Line";
      return jsonError(request, 400, { code: "quote_failed", message });
    }
  }

  if (!isIi1LineExpiryMode(expiryMode)) {
    return jsonError(request, 400, {
      code: "invalid_expiry",
      message: "expiryMode must be 24h or until_archived",
    });
  }
  if (visibility != null && !isIi1LineUserVisibility(visibility)) {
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
      visibility: isIi1LineUserVisibility(visibility) ? visibility : "public",
    });
    return jsonOk(request, { line }, { status: 201 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not drop Line";
    if (/empty|too long/i.test(message)) {
      return jsonError(request, 400, { code: "invalid_line", message });
    }
    if (/migrated/i.test(message)) {
      return jsonError(request, 503, { code: "lines_unavailable", message });
    }
    return jsonError(request, 503, { code: "ship_failed", message });
  }
}
