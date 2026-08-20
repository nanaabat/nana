import { jsonError, jsonOk } from "@/lib/api/http-error";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import { getCurrentUser } from "@/lib/auth/session";
import { listExploreFeedItems } from "@/lib/db/explore-feed";

export async function GET(request: Request) {
  if (
    !assertPublicIntakeRateLimit({
      request,
      kind: "explore-feed",
      ipMaxPerMinute: 60,
    })
  ) {
    return jsonError(request, 429, {
      code: "rate_limited",
      message: "Too many requests",
    });
  }

  const url = new URL(request.url);
  const raw = url.searchParams.get("limit");
  const limit = raw ? Math.min(48, Math.max(1, Number(raw) || 32)) : 32;
  const reshuffle =
    url.searchParams.get("refresh") === "1" || url.searchParams.get("reshuffle") === "1";

  const scopeRaw = url.searchParams.get("scope");
  const scope = scopeRaw === "following" ? "following" : "all";

  try {
    const user = await getCurrentUser();
    const items = await listExploreFeedItems(limit, {
      viewerUserId: user?.id ?? null,
      reshuffle,
      scope,
    });
    return jsonOk(request, { items });
  } catch {
    return jsonError(request, 503, {
      code: "explore_feed_failed",
      message: "Could not load explore feed",
    });
  }
}
