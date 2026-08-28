"use client";

import { Ii1ClientErrorBoundary } from "@/components/explore/Ii1ClientErrorBoundary";
import { Ii1ExploreSearchSkeleton } from "@/components/explore/Ii1ExploreSearchSkeleton";
import { Ii1SearchMasonry } from "@/components/feed/Ii1SearchMasonry";
import { useExploreSearchFeed } from "@/hooks/useExploreSearchFeed";

function Ii1ExploreSearchBody() {
  const { state, retry, loadMore, loadingMore } = useExploreSearchFeed();

  if (state.status === "loading") return <Ii1ExploreSearchSkeleton />;
  if (state.status === "error") {
    return (
      <section className="ii1-search ii1-search--bleed" aria-label="Search">
        <p className="ii1-search__empty">
          {state.message}.{" "}
          <button type="button" className="ii1-search__retry" onClick={retry}>
            Try again
          </button>
        </p>
      </section>
    );
  }
  if (state.status === "empty") {
    return (
      <section className="ii1-search ii1-search--bleed" aria-label="Search">
        <p className="ii1-search__empty">No posts to search yet. Check back soon.</p>
      </section>
    );
  }

  return (
    <Ii1SearchMasonry
      pins={state.pins}
      posts={state.posts}
      viewerSignedIn={state.viewerSignedIn}
      initialLikedIds={state.liked}
      initialSavedIds={state.saved}
      initialRepostedIds={state.reposted}
      hasMore={state.hasMore}
      loadingMore={loadingMore}
      onLoadMore={loadMore}
    />
  );
}

/** Client-only feed via /api/explore/search/feed. Prior RSC caused mobile Safari aborts (PR #497/#498). */
export function Ii1ExploreSearch() {
  return (
    <Ii1ClientErrorBoundary label="Search">
      <Ii1ExploreSearchBody />
    </Ii1ClientErrorBoundary>
  );
}
