"use client";

import { useEffect } from "react";
import { Ii1PostCard } from "@/components/feed/Ii1PostCard";
import { Ii1GuestAccountGate } from "@/components/feed/Ii1GuestAccountGate";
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
  viewerSignedIn?: boolean;
  viewerHandle?: string | null;
  profileHandle?: string;
  feedContext?: "explore" | "profile";
};

/** Profile / search open: same feed card, not a second dark viewer. */
export function Ii1PostSheet({
  open,
  post,
  onClose,
  engagementProps,
  initialCommentsOpen = false,
  viewerSignedIn = false,
  viewerHandle = null,
  profileHandle,
  feedContext = "profile",
}: Props) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open || !post) return null;

  const eng = engagementProps?.(post.id);

  return (
    <div className="ii1-post-sheet" role="dialog" aria-modal="true" aria-label="Post">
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
          post={post}
          feedContext={feedContext}
          profileHandle={profileHandle}
          viewerHandle={viewerHandle}
          viewerSignedIn={viewerSignedIn}
          initialCommentsOpen={initialCommentsOpen}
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
