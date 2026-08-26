"use client";

import { useEffect } from "react";
import { Ii1PostCard } from "@/components/feed/Ii1PostCard";
import type { Ii1Post } from "@/lib/morpho/post-formats";
import type { ShareViewPresentation } from "@/lib/social/share-modes";

type Props = {
  seedId: string;
  posts: Ii1Post[];
  viewerSignedIn: boolean;
  viewerHandle?: string | null;
  shareView?: ShareViewPresentation;
};

/**
 * Shared `/m/{id}` landing: seed post rendered like Explore feed,
 * then similar public posts below. No modal, no browse sign-in gate.
 */
export function Ii1SharedMomentFeed({
  seedId,
  posts,
  viewerSignedIn,
  viewerHandle = null,
  shareView = "post",
}: Props) {
  useEffect(() => {
    const el = document.getElementById(`ii1-post-${seedId}`);
    if (!el) return;
    window.requestAnimationFrame(() => {
      el.scrollIntoView({ block: "start", behavior: "instant" in window ? ("instant" as ScrollBehavior) : "auto" });
    });
  }, [seedId]);

  if (posts.length === 0) return null;

  return (
    <section className="ii1-shared-feed" aria-label="Shared post on II.I">
      <header className="ii1-shared-feed__head">
        <p className="ii1-shared-feed__mark">II.I</p>
        <p className="ii1-shared-feed__lede">
          Shared process. Scroll for more public work. Sign in when you want to love, comment, or Fork.
        </p>
      </header>
      <div className="ii1-feed ii1-feed--explore">
        <div className="ii1-feed__list" role="list">
          {posts.map((post) => (
            <div
              key={post.id}
              id={`ii1-post-${post.id}`}
              role="listitem"
              className={post.id === seedId ? "ii1-shared-feed__seed" : undefined}
            >
              <Ii1PostCard
                post={post}
                feedContext="explore"
                viewerSignedIn={viewerSignedIn}
                viewerHandle={viewerHandle}
                initialPresentation={post.id === seedId ? shareView : undefined}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
