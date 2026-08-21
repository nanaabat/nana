"use client";

import { useEffect, useState } from "react";
import { Ii1PostCard } from "@/components/feed/Ii1PostCard";
import { Ii1ProcessViewer } from "@/components/feed/Ii1ProcessViewer";
import { processStampsToIi1 } from "@/lib/morpho/moment-to-ii1";
import type { Ii1Post } from "@/lib/morpho/post-formats";
import type { ProcessStampRecord } from "@/types/profile";

type Props = {
  posts: Ii1Post[];
  viewerHandle?: string | null;
  viewerSignedIn?: boolean;
  initialLikedIds?: string[];
  initialSavedIds?: string[];
  initialRepostedIds?: string[];
};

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
  const [livePosts, setLivePosts] = useState(posts);

  useEffect(() => {
    setLivePosts(posts);
  }, [posts]);

  useEffect(() => {
    setLikedIds(new Set(initialLikedIds));
  }, [initialLikedIds]);
  useEffect(() => {
    setSavedIds(new Set(initialSavedIds));
  }, [initialSavedIds]);
  useEffect(() => {
    setRepostedIds(new Set(initialRepostedIds));
  }, [initialRepostedIds]);

  async function toggleEngagement(kind: "like" | "save", targetId: string, on: boolean) {
    const setter = kind === "like" ? setLikedIds : setSavedIds;
    setter((prev) => {
      const next = new Set(prev);
      if (on) next.add(targetId);
      else next.delete(targetId);
      return next;
    });
    try {
      await fetch("/api/ii1/engagement", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, targetId, on }),
      });
    } catch {
      /* keep optimistic */
    }
  }

  async function toggleRepost(targetId: string, on: boolean) {
    setRepostedIds((prev) => {
      const next = new Set(prev);
      if (on) next.add(targetId);
      else next.delete(targetId);
      return next;
    });
    try {
      await fetch("/api/ii1/repost", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetId, on }),
      });
    } catch {
      /* keep optimistic */
    }
  }

  function engagementPropsFor(postId: string) {
    const realId = postId.startsWith("repost:") ? postId.split(":").slice(2).join(":") : postId;
    return {
      liked: likedIds.has(realId),
      saved: savedIds.has(realId),
      reposted: repostedIds.has(realId),
      onLike: (on: boolean) => void toggleEngagement("like", realId, on),
      onSave: (on: boolean) => void toggleEngagement("save", realId, on),
      onRepost: (on: boolean) => void toggleRepost(realId, on),
    };
  }

  if (livePosts.length === 0) {
    return (
      <section className="ii1-chron-reels ii1-chron-reels--empty" aria-label="Chronicle">
        <p className="ii1-chron-reels__empty-title">No public Chronicles yet</p>
        <p className="ii1-chron-reels__empty-body">
          When designers attach a vault to process, those projects appear here. Scrub the moments,
          then Fork to take the project and its CAD. Zip when you rejoin a fork.
        </p>
      </section>
    );
  }

  return (
    <section className="ii1-chron-reels ii1-chron-reels--moments" aria-label="Chronicle projects">
      <p className="ii1-chron-reels__hint">
        Swipe projects. Scrub moments on the filmstrip. Love, repost, Fork CAD, Zip to rejoin.
      </p>
      <div className="ii1-chron-reels__scroller" role="list">
        {livePosts.map((post) => {
          const realId = post.id.startsWith("repost:")
            ? post.id.split(":").slice(2).join(":")
            : post.id;
          const eng = engagementPropsFor(realId);
          return (
            <article
              key={post.id}
              id={`ii1-chron-reel-${post.id}`}
              className="ii1-chron-reels__slide ii1-chron-reels__slide--post"
              role="listitem"
            >
              <Ii1PostCard
                post={post}
                feedContext="explore"
                viewerHandle={viewerHandle}
                viewerSignedIn={viewerSignedIn}
                liked={eng.liked}
                saved={eng.saved}
                reposted={eng.reposted}
                onLike={eng.onLike}
                onSave={eng.onSave}
                onRepost={eng.onRepost}
                onOpenImmersive={() => setImmersivePost(post)}
                onProcessContinued={({ momentId, processStamps }) => {
                  const current = livePosts.find((p) => p.id === momentId);
                  if (!current) return;
                  const mapped = processStampsToIi1(momentId, processStamps as ProcessStampRecord[], {
                    url: current.main.url,
                    mediaKind: current.mediaKind === "video" ? "video" : "image",
                    label: current.main.label ?? "COMPLETE",
                  });
                  setLivePosts((prev) =>
                    prev.map((p) =>
                      p.id === momentId
                        ? { ...p, processStamps: mapped, processContinued: true }
                        : p,
                    ),
                  );
                }}
              />
            </article>
          );
        })}
      </div>

      <Ii1ProcessViewer
        open={Boolean(immersivePost)}
        seedPost={immersivePost}
        onClose={() => setImmersivePost(null)}
        viewerSignedIn={viewerSignedIn}
        engagementProps={(postId) => engagementPropsFor(postId)}
      />
    </section>
  );
}
