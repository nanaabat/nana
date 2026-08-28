"use client";

import { useEffect, useState } from "react";
import { Ii1SearchMasonry } from "@/components/feed/Ii1SearchMasonry";
import { exploreItemsToPins } from "@/lib/morpho/ii1-pins";
import { momentsToIi1Posts } from "@/lib/morpho/moment-to-ii1";
import type { ShapedExploreItem } from "@/lib/social/relationship-feed";

type Props = {
  viewerSignedIn?: boolean;
  initialLikedIds?: string[];
  initialSavedIds?: string[];
  initialRepostedIds?: string[];
};

type LoadState = "loading" | "ready" | "error";

/**
 * Client-loaded Explore search: avoids heavy RSC on phone tab navigations
 * (soft nav was aborting the search page and tripping explore/error).
 */
export function Ii1ExploreSearch({
  viewerSignedIn = false,
  initialLikedIds = [],
  initialSavedIds = [],
  initialRepostedIds = [],
}: Props) {
  const [state, setState] = useState<LoadState>("loading");
  const [pins, setPins] = useState<ReturnType<typeof exploreItemsToPins>>([]);
  const [posts, setPosts] = useState<ReturnType<typeof momentsToIi1Posts>>([]);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const res = await fetch("/api/explore/feed?limit=48", { credentials: "include" });
        const data = (await res.json().catch(() => ({}))) as {
          items?: ShapedExploreItem[];
        };
        if (cancelled) return;
        if (!res.ok) {
          setState("error");
          return;
        }
        const items = Array.isArray(data.items) ? data.items : [];
        setPosts(momentsToIi1Posts(items));
        setPins(exploreItemsToPins(items));
        setState("ready");
      } catch {
        if (!cancelled) setState("error");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (state === "loading") {
    return (
      <section className="ii1-search ii1-search--bleed" aria-label="Search" aria-busy="true">
        <p className="ii1-search__empty">Loading search…</p>
      </section>
    );
  }

  if (state === "error") {
    return (
      <section className="ii1-search ii1-search--bleed" aria-label="Search">
        <p className="ii1-search__empty">
          Could not load search.{" "}
          <button
            type="button"
            className="ii1-search__retry"
            onClick={() => window.location.reload()}
          >
            Try again
          </button>
        </p>
      </section>
    );
  }

  return (
    <Ii1SearchMasonry
      pins={pins}
      posts={posts}
      viewerSignedIn={viewerSignedIn}
      initialLikedIds={initialLikedIds}
      initialSavedIds={initialSavedIds}
      initialRepostedIds={initialRepostedIds}
    />
  );
}
