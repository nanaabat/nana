"use client";

import { useEffect } from "react";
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
  post: Ii1Post | null;
  onClose: () => void;
  engagementProps?: (postId: string) => Engagement;
  initialCommentsOpen?: boolean;
  /**
   * Share / DM open: start process play so the sheet lands in play mode
   * (hero + filmstrip scrub). Search expand leaves this false until Play.
   */
  initialPlaying?: boolean;
  viewerSignedIn?: boolean;
  viewerHandle?: string | null;
  profileHandle?: string;
  feedContext?: "explore" | "profile";
};

/** Profile / search / share open: same feed card chrome (hero + filmstrip), not a second dark viewer. */
export function Ii1PostSheet({
  open,
  post,
  onClose,
  engagementProps,
  initialCommentsOpen = false,
  initialPlaying,
  viewerSignedIn = false,
  viewerHandle = null,
  profileHandle,
  feedContext = "profile",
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

  if (!open || !post) return null;

  const eng = engagementProps?.(post.id);
  const startPlaying = Boolean(initialPlaying);

  return (
    <div
      className={`ii1-post-sheet${viewerSignedIn ? "" : " ii1-post-sheet--guest"}`}
      role="dialog"
      aria-modal="true"
      aria-label="Post"
    >
      <button
        type="button"
        className="ii1-post-sheet__backdrop"
        aria-label="Close post"
        onClick={onClose}
      />
      <div className="ii1-post-sheet__panel">
        <header className="ii1-post-sheet__top">
          <button type="button" className="ii1-post-sheet__close" onClick={onClose}>
            Close
          </button>
        </header>
        <Ii1PostCard
          key={`${post.id}:${startPlaying ? "play" : "still"}`}
          post={post}
          feedContext={feedContext}
          profileHandle={profileHandle}
          viewerHandle={viewerHandle}
          viewerSignedIn={viewerSignedIn}
          initialCommentsOpen={initialCommentsOpen}
          initialPlaying={startPlaying}
          liked={eng?.liked}
          saved={eng?.saved}
          reposted={eng?.reposted}
          onLike={eng?.onLike}
          onSave={eng?.onSave}
          onRepost={eng?.onRepost}
        />
        {!viewerSignedIn ? (
          <Ii1GuestAccountGate
            signedIn={false}
            nextPath={`/m/${post.id}`}
          />
        ) : null}
      </div>
    </div>
  );
}
