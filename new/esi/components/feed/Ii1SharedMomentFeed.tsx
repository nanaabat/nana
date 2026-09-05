"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Ii1GuestAccountGate } from "@/components/feed/Ii1GuestAccountGate";
import { Ii1PostCard } from "@/components/feed/Ii1PostCard";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";
import type { Ii1Post } from "@/lib/morpho/post-formats";
import type { ShareViewPresentation } from "@/lib/social/share-modes";
import { trackShareEvent } from "@/lib/social/share-analytics";

type Props = {
  seedId: string;
  posts: Ii1Post[];
  viewerSignedIn: boolean;
  viewerHandle?: string | null;
  shareView?: ShareViewPresentation;
  shareStillIndex?: number | null;
  shareStampId?: string | null;
  shareStateId?: string | null;
};

/**
 * Shared `/m/{id}` landing: seed post rendered like Explore feed,
 * then similar public posts below. Guests can scroll first; Sign in / Sign up
 * reminder appears after scroll depth (not a hard wall on first paint).
 */
export function Ii1SharedMomentFeed({
  seedId,
  posts,
  viewerSignedIn,
  viewerHandle = null,
  shareView = "post",
  shareStillIndex = null,
  shareStampId = null,
  shareStateId = null,
}: Props) {
  const nextPath = `/m/${encodeURIComponent(seedId)}`;
  const signInHref = ii1WelcomeHref({ tab: "signin", next: nextPath });
  const signUpHref = ii1WelcomeHref({ tab: "signup", next: nextPath });
  const [sawMorePosts, setSawMorePosts] = useState(false);

  useEffect(() => {
    trackShareEvent("share.landed", {
      kind: "post",
      id: seedId,
      view: shareView,
      still_index: shareStillIndex ?? undefined,
      has_stamp: Boolean(shareStampId),
      has_state: Boolean(shareStateId),
    });
  }, [seedId, shareView, shareStillIndex, shareStampId, shareStateId]);

  useEffect(() => {
    const el = document.getElementById(`ii1-post-${seedId}`);
    if (!el) return;
    window.requestAnimationFrame(() => {
      el.scrollIntoView({ block: "start", behavior: "instant" in window ? ("instant" as ScrollBehavior) : "auto" });
    });
  }, [seedId]);

  useEffect(() => {
    if (viewerSignedIn || sawMorePosts) return;
    const next = posts.find((p) => p.id !== seedId);
    if (!next) return;
    const el = document.getElementById(`ii1-post-${next.id}`);
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting && e.intersectionRatio >= 0.12)) {
          setSawMorePosts(true);
        }
      },
      { threshold: [0.12, 0.25] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [viewerSignedIn, sawMorePosts, posts, seedId]);

  if (posts.length === 0) return null;

  return (
    <section
      className={`ii1-shared-feed${viewerSignedIn ? "" : " ii1-shared-feed--guest"}`}
      aria-label="Shared post on II.I"
    >
      <header className="ii1-shared-feed__head">
        <p className="ii1-shared-feed__mark">II.I</p>
        <p className="ii1-shared-feed__lede">
          Shared process. Scroll for more public work.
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
                initialStillIndex={post.id === seedId ? shareStillIndex : undefined}
                initialStampId={post.id === seedId ? shareStampId : undefined}
              />
            </div>
          ))}
        </div>
      </div>

      {!viewerSignedIn ? (
        <>
          <aside className="ii1-shared-feed__auth" aria-label="Sign in or Sign up on II.I">
            <p className="ii1-shared-feed__auth-mark">II.I</p>
            <p className="ii1-shared-feed__auth-title">Keep going on II.I</p>
            <p className="ii1-shared-feed__auth-lede">
              Sign in or Sign up to love, comment, Fork, and follow process you care about.
            </p>
            <div className="ii1-shared-feed__auth-actions">
              <Link href={signUpHref} className="ii1-shared-feed__auth-btn ii1-shared-feed__auth-btn--primary">
                Sign up
              </Link>
              <Link href={signInHref} className="ii1-shared-feed__auth-btn">
                Sign in
              </Link>
            </div>
          </aside>
          <Ii1GuestAccountGate
            signedIn={false}
            nextPath={nextPath}
            reveal={sawMorePosts ? "immediate" : "scroll"}
          />
        </>
      ) : null}
    </section>
  );
}
