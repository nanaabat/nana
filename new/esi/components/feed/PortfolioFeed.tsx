"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Ii1PostCard } from "@/components/feed/Ii1PostCard";
import { momentsToIi1Posts } from "@/lib/morpho/moment-to-ii1";
import {
  applyRelationLensToPost,
} from "@/lib/social/relationship-feed";
import type { PortfolioFeedMoment } from "@/lib/portfolio/explore-feed";
import type { ViewerAuthorRelation } from "@/lib/social/relationship-types";

type PortfolioFeedProps = {
  moments: PortfolioFeedMoment[];
  emptyTitle: string;
  emptyBody: string;
  onDelete?: (id: string) => void;
  vaultLinkOverride?: string;
  profileHandle?: string;
  profileDisplayName?: string;
  profileAvatarUrl?: string;
  isOwner?: boolean;
  /** Explore: hide Follow on own posts; signed-out still sees Follow → login. */
  viewerHandle?: string | null;
  viewerSignedIn?: boolean;
  onMediaPositionChange?: (momentId: string, position: string) => void;
  layout?: "instagram" | "masonry";
  feedContext?: "explore" | "profile";
  prependDemo?: boolean;
  initialLikedIds?: string[];
  initialSavedIds?: string[];
  initialRepostedIds?: string[];
};

export function PortfolioFeed({
  moments,
  emptyTitle,
  emptyBody,
  onDelete,
  profileHandle,
  profileDisplayName,
  profileAvatarUrl,
  feedContext = "profile",
  viewerHandle = null,
  viewerSignedIn = false,
  prependDemo = false,
  initialLikedIds = [],
  initialSavedIds = [],
  initialRepostedIds = [],
}: PortfolioFeedProps) {
  const router = useRouter();
  const [likedIds, setLikedIds] = useState(() => new Set(initialLikedIds));
  const [savedIds, setSavedIds] = useState(() => new Set(initialSavedIds));
  const [repostedIds, setRepostedIds] = useState(() => new Set(initialRepostedIds));

  useEffect(() => {
    setLikedIds(new Set(initialLikedIds));
  }, [initialLikedIds]);
  useEffect(() => {
    setSavedIds(new Set(initialSavedIds));
  }, [initialSavedIds]);
  useEffect(() => {
    setRepostedIds(new Set(initialRepostedIds));
  }, [initialRepostedIds]);

  useEffect(() => {
    if (feedContext !== "explore" || typeof window === "undefined") return;
    const postedId = new URLSearchParams(window.location.search).get("posted")?.trim() || "";
    if (!postedId) return;
    const el = document.getElementById(`ii1-post-${postedId}`);
    if (!el) return;
    el.classList.add("is-just-posted");
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    const t = window.setTimeout(() => el.classList.remove("is-just-posted"), 4000);
    return () => window.clearTimeout(t);
  }, [feedContext, moments]);

  const withAuthor = moments.map((m) => {
    const base =
      m.author || !profileHandle
        ? m
        : {
            ...m,
            author: {
              handle: profileHandle,
              displayName: profileDisplayName ?? profileHandle,
              avatarUrl: profileAvatarUrl,
            },
          };
    const authorHandle = base.author?.handle?.toLowerCase() ?? "";
    const own =
      Boolean(viewerHandle) &&
      Boolean(authorHandle) &&
      viewerHandle!.toLowerCase() === authorHandle;
    return {
      ...base,
      canAddProcess: Boolean(base.canAddProcess) || own,
    };
  });

  const posts = momentsToIi1Posts(withAuthor, {
    prependDemo: prependDemo,
    includeDemoWhenEmpty: false,
  }).map((post) => {
    const source = withAuthor.find((m) => m.id === post.id);
    const relation = (source?.viewerRelation ?? post.viewerRelation ?? "none") as ViewerAuthorRelation;
    const shaped = applyRelationLensToPost(
      {
        ...post,
        viewerRelation: relation,
        viewerFollowing: source?.viewerFollowing ?? post.viewerFollowing,
        feedLens: source?.feedLens ?? post.feedLens ?? null,
        canAddProcess: source?.canAddProcess ?? post.canAddProcess,
      },
      relation,
    );
    return shaped;
  });

  async function toggleEngagement(kind: "like" | "save", targetId: string, on: boolean) {
    const realId = targetId.startsWith("repost:") ? targetId.split(":").slice(2).join(":") : targetId;
    if (kind === "like") {
      setLikedIds((prev) => {
        const n = new Set(prev);
        if (on) n.add(realId);
        else n.delete(realId);
        return n;
      });
    } else {
      setSavedIds((prev) => {
        const n = new Set(prev);
        if (on) n.add(realId);
        else n.delete(realId);
        return n;
      });
    }
    try {
      await fetch("/api/ii1/engagement", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, targetId: realId, on }),
      });
    } catch {
      // optimistic UI already applied
    }
  }

  async function toggleRepost(targetId: string, on: boolean) {
    const realId = targetId.startsWith("repost:") ? targetId.split(":").slice(2).join(":") : targetId;
    setRepostedIds((prev) => {
      const n = new Set(prev);
      if (on) n.add(realId);
      else n.delete(realId);
      return n;
    });
    try {
      const res = await fetch("/api/ii1/repost", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetId: realId, on }),
      });
      if (!res.ok) {
        setRepostedIds((prev) => {
          const n = new Set(prev);
          if (on) n.delete(realId);
          else n.add(realId);
          return n;
        });
      }
    } catch {
      setRepostedIds((prev) => {
        const n = new Set(prev);
        if (on) n.delete(realId);
        else n.add(realId);
        return n;
      });
    }
  }

  if (posts.length === 0) {
    return (
      <div className="esi-feed__empty">
        <p className="esi-feed__empty-title">{emptyTitle}</p>
        <p className="esi-feed__empty-body">{emptyBody}</p>
      </div>
    );
  }

  return (
    <div className={`ii1-feed ii1-feed--${feedContext}`}>
      <div className="ii1-feed__list" role="list">
        {posts.map((post) => {
          const realId = post.id.startsWith("repost:")
            ? post.id.split(":").slice(2).join(":")
            : post.id;
          return (
            <div key={post.id} id={`ii1-post-${post.id}`}>
              <Ii1PostCard
                post={post}
                feedContext={feedContext}
                profileHandle={profileHandle}
                viewerHandle={viewerHandle}
                viewerSignedIn={viewerSignedIn}
                onDelete={onDelete}
                liked={likedIds.has(realId)}
                saved={savedIds.has(realId)}
                reposted={repostedIds.has(realId)}
                onLike={(on) => void toggleEngagement("like", realId, on)}
                onSave={(on) => void toggleEngagement("save", realId, on)}
                onRepost={(on) => void toggleRepost(realId, on)}
                onProcessContinued={() => router.refresh()}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
