"use client";

import { useEffect, type ReactNode } from "react";
import { Ii1PostCard } from "@/components/feed/Ii1PostCard";
import { Ii1GuestAccountGate } from "@/components/feed/Ii1GuestAccountGate";
import { lockBodyScroll } from "@/lib/ui/body-scroll-lock";
import type { Ii1Post } from "@/lib/morpho/post-formats";

type Engagement = {
  liked?: boolean;
  saved?: boolean;
  reposted?: boolean;
  onLike?: (on: boolean) => void;
  onSave?: (on: boolean) => void;
  onRepost?: (on: boolean) => void;
};

type Props = {
  open: boolean;
  posts: Ii1Post[];
  seedId: string | null;
  onClose: () => void;
  title?: string;
  handle: string;
  headerAction?: ReactNode;
  engagementProps?: (postId: string) => Engagement;
  initialCommentsOpen?: boolean;
  viewerSignedIn?: boolean;
  viewerHandle?: string | null;
  profileHandle?: string;
};

/**
 * Profile grid open: vertical scroll of that tab's posts, focused on the tapped id.
 * Same card + scroll-to-seed pattern as `/m/{id}` Ii1SharedMomentFeed.
 */
export function Ii1ProfilePostsFeed({
  open,
  posts,
  seedId,
  onClose,
  title = "Posts",
  handle,
  headerAction,
  engagementProps,
  initialCommentsOpen = false,
  viewerSignedIn = false,
  viewerHandle = null,
  profileHandle,
}: Props) {
  useEffect(() => {
    if (!open) return;
    const unlock = lockBodyScroll();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      unlock();
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !seedId) return;
    const el = document.getElementById(`ii1-profile-post-${seedId}`);
    if (!el) return;
    window.requestAnimationFrame(() => {
      el.scrollIntoView({
        block: "start",
        behavior: "instant" in window ? ("instant" as ScrollBehavior) : "auto",
      });
    });
  }, [open, seedId, posts]);

  if (!open || !seedId || posts.length === 0) return null;

  return (
    <div className="ii1-profile-posts" role="dialog" aria-modal="true" aria-label={title}>
      <header className="ii1-profile-posts__top">
        <button type="button" className="ii1-profile-posts__back" onClick={onClose}>
          Back
        </button>
        <div className="ii1-profile-posts__titles">
          <p className="ii1-profile-posts__title">{title}</p>
          {handle ? <p className="ii1-profile-posts__handle">@{handle}</p> : null}
        </div>
        <div className="ii1-profile-posts__action">{headerAction ?? null}</div>
      </header>
      <div className="ii1-profile-posts__scroll">
        <div className="ii1-feed ii1-feed--explore">
          <div className="ii1-feed__list" role="list">
            {posts.map((post) => {
              const eng = engagementProps?.(post.id);
              const isSeed = post.id === seedId;
              return (
                <div
                  key={post.id}
                  id={`ii1-profile-post-${post.id}`}
                  role="listitem"
                  className={isSeed ? "ii1-profile-posts__seed" : undefined}
                >
                  <Ii1PostCard
                    post={post}
                    feedContext="profile"
                    profileHandle={profileHandle}
                    viewerHandle={viewerHandle}
                    viewerSignedIn={viewerSignedIn}
                    initialCommentsOpen={Boolean(isSeed && initialCommentsOpen)}
                    liked={eng?.liked}
                    saved={eng?.saved}
                    reposted={eng?.reposted}
                    onLike={eng?.onLike}
                    onSave={eng?.onSave}
                    onRepost={eng?.onRepost}
                  />
                </div>
              );
            })}
          </div>
        </div>
        {!viewerSignedIn ? (
          <Ii1GuestAccountGate signedIn={false} nextPath={`/m/${seedId}`} />
        ) : null}
      </div>
    </div>
  );
}
