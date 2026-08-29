"use client";

import { Ii1ClientErrorBoundary } from "@/components/explore/Ii1ClientErrorBoundary";
import { Ii1SearchMasonry } from "@/components/feed/Ii1SearchMasonry";
import { useExploreSearchFeed } from "@/hooks/useExploreSearchFeed";

function Ii1ExploreSearchBody() {
  const { state, retry, loadMore, loadingMore } = useExploreSearchFeed();
  const ready = state.status === "ready";

  return (
    <Ii1SearchMasonry
      pins={ready ? state.pins : []}
      posts={ready ? state.posts : []}
      viewerSignedIn={ready ? state.viewerSignedIn : false}
      initialLikedIds={ready ? state.liked : []}
      initialSavedIds={ready ? state.saved : []}
      initialRepostedIds={ready ? state.reposted : []}
      hasMore={ready ? state.hasMore : false}
      loadingMore={loadingMore}
      onLoadMore={loadMore}
      bootLoading={state.status === "loading"}
      feedError={state.status === "error" ? state.message : null}
      onRetry={retry}
    />
  );
}

/** Client-only feed via /api/explore/search/feed. Prior RSC caused mobile Safari aborts (PR #497/#498). */
export function Ii1ExploreSearch() {
  return (
    <Ii1ClientErrorBoundary
      label="Search"
      fallback={
        <Ii1SearchMasonry
          pins={[]}
          posts={[]}
          feedError="Could not load search"
          onRetry={() => window.location.reload()}
        />
      }
    >
      <Ii1ExploreSearchBody />
    </Ii1ClientErrorBoundary>
  );
}
