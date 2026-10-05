import { jsonError, jsonOk } from "@/lib/api/http-error";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import { getCurrentUser } from "@/lib/auth/session";
import { searchPublicLinesForExplore } from "@/lib/db/ii1-lines";
import { flattenLinesToSearchTiles } from "@/lib/explore/search-flatten";
import { isImplementationProbeQuery } from "@/lib/security/ai-crawlers";

export async function GET(request: Request) {
  if (!assertPublicIntakeRateLimit({ request, kind: "explore-search-lines", ipMaxPerMinute: 90 })) {
    return jsonError(request, 429, { code: "rate_limited", message: "Too many requests" });
  }

  const url = new URL(request.url);
  const q = String(url.searchParams.get("q") || "").trim();
  if (!q || isImplementationProbeQuery(q)) {
    return jsonOk(request, {
      tiles: [],
      pins: [],
      offset: 0,
      limit: 20,
      hasMore: false,
      nextOffset: null,
    });
  }

  const offset = Math.max(0, Number(url.searchParams.get("offset") ?? 0) || 0);
  const limit = Math.min(40, Math.max(1, Number(url.searchParams.get("limit") ?? 20) || 20));

  try {
    const user = await getCurrentUser();
    const rows = await searchPublicLinesForExplore({
      query: q,
      viewerUserId: user?.id ?? null,
      limit: limit + 1,
      offset,
    });
    const page = rows.slice(0, limit);
    const hasMore = rows.length > limit;
    const { tiles, pins } = flattenLinesToSearchTiles(page);
    return jsonOk(request, {
      tiles,
      pins,
      lines: page,
      offset,
      limit,
      hasMore,
      nextOffset: hasMore ? offset + limit : null,
    });
  } catch {
    return jsonError(request, 503, { code: "search_lines_failed", message: "Could not search Lines" });
  }
}
