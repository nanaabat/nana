import type { ExploreSearchFeedPage } from "@/lib/explore/search-types";

export type SearchFeedFetchResult =
  | { ok: true; data: ExploreSearchFeedPage }
  | { ok: false; message: string };

const FEED_URL = "/api/explore/search/feed";

function normalizeFeedPage(raw: unknown): ExploreSearchFeedPage | null {
  if (!raw || typeof raw !== "object") return null;
  const body = raw as Record<string, unknown>;
  return {
    viewerSignedIn: body.viewerSignedIn === true,
    items: Array.isArray(body.items) ? body.items : [],
    tiles: Array.isArray(body.tiles) ? body.tiles : [],
    posts: Array.isArray(body.posts) ? body.posts : [],
    pins: Array.isArray(body.pins) ? body.pins : [],
    liked: Array.isArray(body.liked) ? body.liked.filter((id): id is string => typeof id === "string") : [],
    saved: Array.isArray(body.saved) ? body.saved.filter((id): id is string => typeof id === "string") : [],
    reposted: Array.isArray(body.reposted)
      ? body.reposted.filter((id): id is string => typeof id === "string")
      : [],
    offset: typeof body.offset === "number" ? body.offset : 0,
    limit: typeof body.limit === "number" ? body.limit : 48,
    hasMore: body.hasMore === true,
    nextOffset: typeof body.nextOffset === "number" ? body.nextOffset : null,
  };
}

export async function fetchExploreSearchFeed(
  opts: { offset?: number; limit?: number; signal?: AbortSignal } = {},
): Promise<SearchFeedFetchResult> {
  const params = new URLSearchParams();
  if (opts.offset != null) params.set("offset", String(opts.offset));
  if (opts.limit != null) params.set("limit", String(opts.limit));
  const url = params.toString() ? `${FEED_URL}?${params}` : FEED_URL;

  try {
    const res = await fetch(url, { credentials: "include", signal: opts.signal });
    const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok) {
      return { ok: false, message: typeof json?.message === "string" ? json.message : "Could not load search" };
    }
    const data = normalizeFeedPage(json);
    if (!data) return { ok: false, message: "Invalid search response" };
    return { ok: true, data };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return { ok: false, message: "Search load cancelled" };
    }
    return { ok: false, message: "Could not load search" };
  }
}
