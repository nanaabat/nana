"use client";

import { useEffect, useState } from "react";
import { Ii1PostCard } from "@/components/feed/Ii1PostCard";
import { Ii1ProcessViewer } from "@/components/feed/Ii1ProcessViewer";
import type { Ii1Post } from "@/lib/morpho/post-formats";

type Props = {
  posts: Ii1Post[];
  viewerHandle?: string | null;
  viewerSignedIn?: boolean;
  initialLikedIds?: string[];
  initialSavedIds?: string[];
  initialRepostedIds?: string[];
};

function realPostId(id: string): string {
  return id.startsWith("repost:") ? id.split(":").slice(2).join(":") : id;
}

/**
 * Chronicle Discover: same process-card scroll as profile Process,
 * not a shallow cover-reel scrub. Per-post S/T slides live on Ii1PostCard.
 */
export function Ii1ChronicleReels({
  posts,
  viewerHandle = null,
  viewerSignedIn = false,
  initialLikedIds = [],
  initialSavedIds = [],
  initialRepostedIds = [],
}: Props) {
  const [likedIds, setLikedIds] = useState(() => new Set(initialLikedIds));
  const [savedIds, setSavedIds] = useState(() => new Set(initialSavedIds));
  const [repostedIds, setRepostedIds] = useState(() => new Set(initialRepostedIds));
  const [immersivePost, setImmersivePost] = useState<Ii1Post | null>(null);

  useEffect(() => {
    setLikedIds(new Set(initialLikedIds));
  }, [initialLikedIds]);
  useEffect(() => {
    setSavedIds(new Set(initialSavedIds));
  }, [initialSavedIds]);
  useEffect(() => {
    setRepostedIds(new Set(initialRepostedIds));
  }, [initialRepostedIds]);

  function engagementFor(postId: string) {
    const id = realPostId(postId);
    return {
      liked: likedIds.has(id),
      saved: savedIds.has(id),
      reposted: repostedIds.has(id),
      onLike: (on: boolean) => {
        setLikedIds((prev) => {
          const next = new Set(prev);
          if (on) next.add(id);
          else next.delete(id);
          return next;
        });
      },
      onSave: (on: boolean) => {
        setSavedIds((prev) => {
          const next = new Set(prev);
          if (on) next.add(id);
          else next.delete(id);
          return next;
        });
      },
      onRepost: (on: boolean) => {
        setRepostedIds((prev) => {
          const next = new Set(prev);
          if (on) next.add(id);
          else next.delete(id);
          return next;
        });
      },
    };
  }

  if (posts.length === 0) {
    return (
      <section className="ii1-chron-reels ii1-chron-reels--empty" aria-label="Chronicle">
        <p className="ii1-chron-reels__empty-title">No public Chronicles yet</p>
        <p className="ii1-chron-reels__empty-body">
          When designers attach a vault to process, those projects appear here. Open Chronicle or
          Fork to take the project and its CAD.
        </p>
      </section>
    );
  }

  return (
    <section className="ii1-chron-reels ii1-chron-reels--process" aria-label="Chronicle projects">
      <p className="ii1-chron-reels__hint">
        Process scroll · left/right for steps · up/down for lanes
      </p>
      <div className="ii1-chron-reels__scroller" role="list">
        {posts.map((post) => (
          <div key={post.id} className="ii1-chron-reels__snap" role="listitem">
            <Ii1PostCard
              post={post}
              feedContext="explore"
              viewerHandle={viewerHandle}
              viewerSignedIn={viewerSignedIn}
              {...engagementFor(post.id)}
              onOpenImmersive={() => setImmersivePost(post)}
            />
          </div>
        ))}
      </div>

      <Ii1ProcessViewer
        open={Boolean(immersivePost)}
        seedPost={immersivePost}
        onClose={() => setImmersivePost(null)}
        viewerSignedIn={viewerSignedIn}
        engagementProps={(postId) => engagementFor(postId)}
      />
    </section>
  );
}
