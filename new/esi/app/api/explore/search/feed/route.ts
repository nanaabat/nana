import { jsonError, jsonOk } from "@/lib/api/http-error";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import { getCurrentUser } from "@/lib/auth/session";
import { listExploreFeedItems } from "@/lib/db/explore-feed";
import { listLikedIds, listSavedIds } from "@/lib/db/ii1-engagement";
import { listRepostedIds } from "@/lib/db/ii1-reposts";
import { flattenExploreItemsToSearchTiles } from "@/lib/explore/search-flatten";

const MAX_FETCH = 240;

export async function GET(request: Request) {
  if (
    !assertPublicIntakeRateLimit({
      request,
      kind: "explore-search-feed",
      ipMaxPerMinute: 90,
    })
  ) {
    return jsonError(request, 429, { code: "rate_limited", message: "Too many requests" });
  }

  const url = new URL(request.url);
  const offset = Math.max(0, Number(url.searchParams.get("offset") ?? 0) || 0);
  const pageSize = Math.min(48, Math.max(1, Number(url.searchParams.get("limit") ?? 48) || 48));
  const fetchLimit = Math.min(MAX_FETCH, offset + pageSize + 1);

  try {
    const user = await getCurrentUser();
    const viewerUserId = user?.id ?? null;
    const [items, liked, saved, reposted] = await Promise.all([
      listExploreFeedItems(fetchLimit, { viewerUserId }).catch(() => []),
      viewerUserId ? listLikedIds(viewerUserId).catch(() => [] as string[]) : Promise.resolve([]),
      viewerUserId ? listSavedIds(viewerUserId).catch(() => [] as string[]) : Promise.resolve([]),
      viewerUserId ? listRepostedIds(viewerUserId).catch(() => [] as string[]) : Promise.resolve([]),
    ]);

    const pageItems = items.slice(offset, offset + pageSize);
    const { tiles, posts, pins } = flattenExploreItemsToSearchTiles(pageItems);
    const hasMore = items.length > offset + pageSize;

    return jsonOk(request, {
      viewerSignedIn: Boolean(user),
      items: pageItems,
      tiles,
      posts,
      pins,
      liked,
      saved,
      reposted,
      offset,
      limit: pageSize,
      hasMore,
      nextOffset: hasMore ? offset + pageSize : null,
    });
  } catch {
    return jsonError(request, 503, { code: "search_feed_failed", message: "Could not load search" });
  }
}
