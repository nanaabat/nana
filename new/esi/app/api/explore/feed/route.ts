import { jsonError, jsonOk } from "@/lib/api/http-error";
import { listExploreFeedItems } from "@/lib/db/explore-feed";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const raw = url.searchParams.get("limit");
  const limit = raw ? Math.min(96, Math.max(1, Number(raw) || 64)) : 64;

  try {
    const items = await listExploreFeedItems(limit);
    return jsonOk(request, { items });
  } catch (e) {
    return jsonError(request, 503, {
      code: "explore_feed_failed",
      message: e instanceof Error ? e.message : "Could not load explore feed",
    });
  }
}
