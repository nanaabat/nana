"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fetchExploreSearchFeed } from "@/lib/explore/search-feed-client";
import type { SearchTile } from "@/lib/explore/search-types";
import { isSearchGridCoverUrl } from "@/lib/media/moment-media-ref";
import type { Ii1Pin } from "@/lib/morpho/ii1-pins";
import type { Ii1Post } from "@/lib/morpho/post-formats";

export type ExploreSearchFeedState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "empty" }
  | {
      status: "ready";
      pins: Ii1Pin[];
      posts: Ii1Post[];
      tiles: SearchTile[];
      viewerSignedIn: boolean;
      liked: string[];
      saved: string[];
      reposted: string[];
      hasMore: boolean;
      nextOffset: number | null;
    };

/** Keep the first request inside Vercel Hobby's ~10s function budget. */
const PAGE_SIZE = 8;

function countRenderablePins(pins: Ii1Pin[]): number {
  return pins.filter((p) => isSearchGridCoverUrl(p.src)).length;
}

export function useExploreSearchFeed() {
  const [state, setState] = useState<ExploreSearchFeedState>({ status: "loading" });
  const [loadingMore, setLoadingMore] = useState(false);
  const attemptRef = useRef(0);
  const pinsRef = useRef<Ii1Pin[]>([]);
  const postsRef = useRef<Ii1Post[]>([]);
  const tilesRef = useRef<SearchTile[]>([]);
  const nextOffsetRef = useRef<number | null>(null);

  const applyPage = useCallback(
    (append: boolean, data: Extract<Awaited<ReturnType<typeof fetchExploreSearchFeed>>, { ok: true }>["data"]) => {
      const posts = append ? [...postsRef.current, ...data.posts] : data.posts;
      const tiles = append ? [...tilesRef.current, ...data.tiles] : data.tiles;
      const pins = append ? [...pinsRef.current, ...data.pins] : data.pins;
      postsRef.current = posts;
      tilesRef.current = tiles;
      pinsRef.current = pins;
      nextOffsetRef.current = data.nextOffset;

      const renderable = countRenderablePins(pins);
      if (renderable === 0 && data.hasMore && data.nextOffset != null) {
        setState({ status: "loading" });
        return "need-more" as const;
      }
      if (renderable === 0 && !data.hasMore) {
        setState({ status: "empty" });
        return "done" as const;
      }
      setState({
        status: "ready",
        pins,
        posts,
        tiles,
        viewerSignedIn: data.viewerSignedIn,
        liked: data.liked,
        saved: data.saved,
        reposted: data.reposted,
        hasMore: data.hasMore,
        nextOffset: data.nextOffset,
      });
      return "done" as const;
    },
    [],
  );

  const load = useCallback(async (attempt: number, offset = 0, append = false, depth = 0) => {
    if (!append) setState({ status: "loading" });
    const result = await fetchExploreSearchFeed({ offset, limit: PAGE_SIZE });
    if (attempt !== attemptRef.current) return;
    if (!result.ok) {
      if (!append) setState({ status: "error", message: result.message });
      return;
    }
    const outcome = applyPage(append, result.data);
    if (
      outcome === "need-more" &&
      result.data.nextOffset != null &&
      depth < 8
    ) {
      void load(attempt, result.data.nextOffset, true, depth + 1);
    } else if (outcome === "need-more") {
      setState({ status: "error", message: "Could not load search grid" });
    }
  }, [applyPage]);

  const retry = useCallback(() => {
    attemptRef.current += 1;
    pinsRef.current = [];
    postsRef.current = [];
    tilesRef.current = [];
    nextOffsetRef.current = null;
    void load(attemptRef.current, 0, false);
  }, [load]);

  const loadMore = useCallback(async () => {
    if (loadingMore) return;
    const offset = nextOffsetRef.current;
    if (offset == null) return;
    setLoadingMore(true);
    attemptRef.current += 1;
    const attempt = attemptRef.current;
    const result = await fetchExploreSearchFeed({ offset, limit: PAGE_SIZE });
    setLoadingMore(false);
    if (attempt !== attemptRef.current || !result.ok) return;
    applyPage(true, result.data);
  }, [applyPage, loadingMore]);

  useEffect(() => {
    attemptRef.current += 1;
    void load(attemptRef.current, 0, false);
  }, [load]);

  return { state, retry, loadMore, loadingMore };
}
