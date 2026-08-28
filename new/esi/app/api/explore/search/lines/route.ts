import { jsonError, jsonOk } from "@/lib/api/http-error";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import { searchPublicLinesForExplore } from "@/lib/db/ii1-lines";
import { flattenLinesToSearchTiles } from "@/lib/explore/search-flatten";

export async function GET(request: Request) {
  if (!assertPublicIntakeRateLimit({ request, kind: "explore-search-lines", ipMaxPerMinute: 90 })) {
    return jsonError(request, 429, { code: "rate_limited", message: "Too many requests" });
  }
  const url = new URL(request.url);
  const query = (url.searchParams.get("q") ?? "").trim();
  if (!query) return jsonError(request, 400, { code: "missing_query", message: "Missing search query" });
  const offset = Math.max(0, Number(url.searchParams.get("offset") ?? 0) || 0);
  const pageSize = Math.min(48, Math.max(1, Number(url.searchParams.get("limit") ?? 24) || 24));
  try {
    const { lines, hasMore } = await searchPublicLinesForExplore({ query, offset, limit: pageSize });
    const { tiles, pins } = flattenLinesToSearchTiles(lines);
    return jsonOk(request, { tiles, lines, pins, offset, limit: pageSize, hasMore, nextOffset: hasMore ? offset + pageSize : null });
  } catch {
    return jsonError(request, 503, { code: "search_lines_failed", message: "Could not search Lines" });
  }
}
