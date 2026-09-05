"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Ii1FeedItemBoundary } from "@/components/feed/Ii1FeedItemBoundary";
import { Ii1PostCard } from "@/components/feed/Ii1PostCard";
import { Ii1PostSheet } from "@/components/feed/Ii1PostSheet";
import { momentsToIi1Posts } from "@/lib/morpho/moment-to-ii1";
import {
  applyRelationLensToPost,
} from "@/lib/social/relationship-feed";
import type { PortfolioFeedMoment } from "@/lib/portfolio/explore-feed";
import type { ViewerAuthorRelation } from "@/lib/social/relationship-types";
import { requireIi1Account } from "@/lib/ii1/welcome-href";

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
  /** Explore tab: all = For You, following = chrono following. */
  feedScope?: "all" | "following";
  prependDemo?: boolean;
  initialLikedIds?: string[];
  initialSavedIds?: string[];
  initialRepostedIds?: string[];
};

const PULL_THRESHOLD = 72;

export function PortfolioFeed({
  moments,
  emptyTitle,
  emptyBody,
  onDelete,
  profileHandle,
  profileDisplayName,
  profileAvatarUrl,
  feedContext = "profile",
  feedScope = "all",
  viewerHandle = null,
  viewerSignedIn = false,
  prependDemo = false,
  initialLikedIds = [],
  initialSavedIds = [],
  initialRepostedIds = [],
}: PortfolioFeedProps) {
  const [liveMoments, setLiveMoments] = useState(moments);
  const [likedIds, setLikedIds] = useState(() => new Set(initialLikedIds));
  const [savedIds, setSavedIds] = useState(() => new Set(initialSavedIds));
  const [repostedIds, setRepostedIds] = useState(() => new Set(initialRepostedIds));
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [viewerTimeMachineMark, setViewerTimeMachineMark] = useState(false);
  const [pullPx, setPullPx] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [awaitingPosted, setAwaitingPosted] = useState(false);
  const touchStartY = useRef<number | null>(null);
  const pulling = useRef(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!viewerSignedIn) {
      setViewerTimeMachineMark(false);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/me", { credentials: "include", cache: "no-store" });
        const data = await res.json().catch(() => ({}));
        if (cancelled || !res.ok) return;
        setViewerTimeMachineMark((data as { timeMachineMark?: boolean }).timeMachineMark === true);
      } catch {
        /* optional */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [viewerSignedIn]);

  useEffect(() => {
    setLiveMoments((prev) => {
      if (feedContext !== "explore" || typeof window === "undefined") return moments;
      const postedId = new URLSearchParams(window.location.search).get("posted")?.trim() || "";
      if (!postedId) return moments;
      const pinned =
        prev.find((m) => m.id === postedId) ?? moments.find((m) => m.id === postedId) ?? null;
      if (!pinned) return moments;
      // Just-posted card always leads the feed, even when ranking prefers an older hit.
      return [pinned, ...moments.filter((m) => m.id !== postedId)];
    });
  }, [moments, feedContext]);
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
    let cancelled = false;

    function pinFirst(list: PortfolioFeedMoment[]): PortfolioFeedMoment[] {
      const hit = list.find((m) => m.id === postedId);
      if (!hit) return list;
      return [hit, ...list.filter((m) => m.id !== postedId)];
    }

    function hasPosted(list: PortfolioFeedMoment[]) {
      return list.some((m) => m.id === postedId);
    }

    function highlight() {
      const el = document.getElementById(`ii1-post-${postedId}`);
      if (!el) return;
      el.classList.add("is-just-posted");
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      window.setTimeout(() => el.classList.remove("is-just-posted"), 4000);
    }

    async function pinPosted() {
      // Already in the SSR/live list: still force top (do not only highlight mid-feed).
      if (hasPosted(liveMoments)) {
        setLiveMoments((prev) => pinFirst(prev));
        window.setTimeout(highlight, 80);
        return;
      }
      setAwaitingPosted(true);
      setRefreshing(true);
      try {
        // No refresh=1: reshuffle jitter can bury a brand-new post under engaged cards.
        const scopeQ = feedScope === "following" ? "&scope=following" : "";
        const res = await fetch(`/api/explore/feed?limit=48${scopeQ}`, {
          credentials: "include",
          cache: "no-store",
        });
        const data = await res.json().catch(() => ({}));
        const items = Array.isArray(data?.items)
          ? (data.items as PortfolioFeedMoment[])
          : Array.isArray(data?.data?.items)
            ? (data.data.items as PortfolioFeedMoment[])
            : [];
        if (!cancelled && res.ok && items.length > 0) {
          setLiveMoments(pinFirst(items));
        }
        if (!cancelled && !hasPosted(items)) {
          const mineRes = await fetch("/api/moments", { credentials: "include", cache: "no-store" });
          const mineData = await mineRes.json().catch(() => ({}));
          const mineList = Array.isArray(mineData?.moments)
            ? mineData.moments
            : Array.isArray(mineData?.data?.moments)
              ? mineData.data.moments
              : [];
          const mine = (mineList as PortfolioFeedMoment[]).find((m) => m.id === postedId) ?? null;
          if (mine) {
            setLiveMoments((prev) => {
              if (prev.some((m) => m.id === postedId)) return pinFirst(prev);
              const withAuthor: PortfolioFeedMoment = {
                ...mine,
                author: mine.author || {
                  handle: viewerHandle || "you",
                  displayName: viewerHandle || "You",
                },
              };
              return [withAuthor, ...prev];
            });
          }
        }
      } catch {
        /* keep current feed */
      } finally {
        if (!cancelled) {
          setRefreshing(false);
          setAwaitingPosted(false);
          window.setTimeout(highlight, 80);
        }
      }
    }

    void pinPosted();
    return () => {
      cancelled = true;
    };
    // Pin once after Post lands on Explore.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feedContext]);

  useEffect(() => {
    if (feedContext !== "explore" || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const openId = params.get("open")?.trim() || params.get("post")?.trim() || "";
    if (!openId) return;
    let cancelled = false;

    function stripOpenParam() {
      params.delete("open");
      params.delete("post");
      const q = params.toString();
      window.history.replaceState(null, "", q ? `${window.location.pathname}?${q}` : window.location.pathname);
    }

    async function openFromDeepLink() {
      const inFeed = liveMoments.some((m) => m.id === openId);
      if (inFeed) {
        setExpandedPostId(openId);
        stripOpenParam();
        return;
      }
      try {
        const res = await fetch(`/api/moments/${encodeURIComponent(openId)}`, {
          credentials: "include",
          cache: "no-store",
        });
        const data = await res.json().catch(() => ({}));
        const moment = data?.moment ?? data?.data?.moment ?? null;
        if (!cancelled && res.ok && moment?.id) {
          setLiveMoments((prev) => {
            if (prev.some((m) => m.id === moment.id)) return prev;
            return [moment as PortfolioFeedMoment, ...prev];
          });
          setExpandedPostId(String(moment.id));
        }
      } catch {
        /* keep feed as-is */
      } finally {
        if (!cancelled) stripOpenParam();
      }
    }

    void openFromDeepLink();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- open once from URL
  }, [feedContext]);

  useEffect(() => {
    if (feedContext !== "explore" || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("posted")?.trim() || params.get("open")?.trim() || params.get("post")?.trim()) return;
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [feedContext]);

  async function refreshFeed() {
    if (refreshing || feedContext !== "explore") return;
    setRefreshing(true);
    try {
      const scopeQ = feedScope === "following" ? "&scope=following" : "";
      const res = await fetch(`/api/explore/feed?limit=32&refresh=1${scopeQ}`, {
        credentials: "include",
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      const items = Array.isArray(data?.items) ? data.items : [];
      if (res.ok && items.length > 0) {
        setLiveMoments(items as PortfolioFeedMoment[]);
        if (typeof window !== "undefined") {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
        return;
      }
      // Keep showing current feed if the API is empty; avoid a second full RSC reload.
    } catch {
      // Keep current feed on network blip
    } finally {
      setRefreshing(false);
      setPullPx(0);
    }
  }

  function bumpProcessContinued(momentId: string, processStamps: PortfolioFeedMoment["processStamps"]) {
    const nowIso = new Date().toISOString();
    setLiveMoments((prev) => {
      const idx = prev.findIndex((m) => m.id === momentId);
      if (idx < 0) return prev;
      const current = prev[idx]!;
      const last = processStamps && processStamps.length > 0 ? processStamps[processStamps.length - 1] : null;
      // Only promote cover from a primary-type (T1) face; Y-only appends keep cover.
      const primaryFace =
        last?.options?.find((o) => (o.sortOrder ?? 0) === 0)?.mediaUrl ||
        (last?.options?.some((o) => (o.sortOrder ?? 0) > 0) ? undefined : last?.faceMediaUrl);
      const primaryKind =
        last?.options?.find((o) => (o.sortOrder ?? 0) === 0)?.mediaKind ||
        (primaryFace ? last?.faceMediaKind : undefined);
      const updated: PortfolioFeedMoment = {
        ...current,
        processStamps: processStamps ?? current.processStamps,
        processUpdatedAt: nowIso,
        processContinued: true,
        createdAt: nowIso,
        mediaUrl: primaryFace || current.mediaUrl,
        mediaKind: primaryKind || current.mediaKind,
      };
      const rest = prev.filter((_, i) => i !== idx);
      return [updated, ...rest];
    });
    if (feedContext === "explore" && typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function scrollTop(): number {
    if (typeof window === "undefined") return 0;
    return window.scrollY || document.documentElement.scrollTop || 0;
  }

  function onTouchStart(e: React.TouchEvent) {
    if (feedContext !== "explore" || refreshing) return;
    if (scrollTop() > 2) {
      touchStartY.current = null;
      return;
    }
    touchStartY.current = e.touches[0]?.clientY ?? null;
    pulling.current = true;
  }

  function onTouchMove(e: React.TouchEvent) {
    if (!pulling.current || touchStartY.current == null || refreshing) return;
    if (scrollTop() > 2) {
      setPullPx(0);
      return;
    }
    const y = e.touches[0]?.clientY ?? touchStartY.current;
    const delta = Math.max(0, y - touchStartY.current);
    if (delta > 0) {
      setPullPx(Math.min(120, delta * 0.55));
    }
  }

  function onTouchEnd() {
    if (!pulling.current) return;
    pulling.current = false;
    touchStartY.current = null;
    if (pullPx >= PULL_THRESHOLD) {
      void refreshFeed();
    } else {
      setPullPx(0);
    }
  }

  const withAuthor = liveMoments.map((m) => {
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

  let posts: ReturnType<typeof momentsToIi1Posts> = [];
  try {
    posts = momentsToIi1Posts(withAuthor, {
      prependDemo: prependDemo,
      includeDemoWhenEmpty:
        process.env.NODE_ENV === "development" &&
        feedContext === "explore" &&
        feedScope === "all",
    }).map((post) => {
      try {
        const source = withAuthor.find((m) => m.id === post.id);
        const relation = (source?.viewerRelation ?? post.viewerRelation ?? "none") as ViewerAuthorRelation;
        const authorHandle = post.author?.handle?.toLowerCase() ?? "";
        const isOwner =
          Boolean(viewerHandle) &&
          Boolean(authorHandle) &&
          viewerHandle!.toLowerCase() === authorHandle;
        return applyRelationLensToPost(
          {
            ...post,
            viewerRelation: relation,
            viewerFollowing: source?.viewerFollowing ?? post.viewerFollowing,
            feedLens: source?.feedLens ?? post.feedLens ?? null,
            canAddProcess: source?.canAddProcess ?? post.canAddProcess,
          },
          relation,
          { isOwner },
        );
      } catch {
        return post;
      }
    });
  } catch {
    posts = [];
  }

  async function toggleEngagement(kind: "like" | "save", targetId: string, on: boolean) {
    const realId = targetId.startsWith("repost:") ? targetId.split(":").slice(2).join(":") : targetId;
    const guestNext = `/m/${realId}`;
    if (!requireIi1Account(viewerSignedIn, guestNext)) return;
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
    const guestNext = `/m/${realId}`;
    if (!requireIi1Account(viewerSignedIn, guestNext)) return;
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

  const expandedPost = useMemo(
    () => posts.find((p) => p.id === expandedPostId) ?? null,
    [posts, expandedPostId],
  );

  function engagementPropsForPost(postId: string) {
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

  const loadingFeed = refreshing || awaitingPosted;

  if (posts.length === 0 && !loadingFeed) {
    return (
      <div className="esi-feed__empty">
        <p className="esi-feed__empty-title">{emptyTitle}</p>
        <p className="esi-feed__empty-body">{emptyBody}</p>
      </div>
    );
  }

  const pullProgress = Math.min(1, pullPx / PULL_THRESHOLD);

  return (
    <div
      ref={rootRef}
      className={`ii1-feed ii1-feed--${feedContext}`}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
    >
      {feedContext === "explore" ? (
        <div
          className={`ii1-feed__pull${loadingFeed ? " is-refreshing" : ""}${
            pullPx > 0 ? " is-pulling" : ""
          }`}
          style={{ height: loadingFeed ? 56 : pullPx }}
          aria-hidden={!loadingFeed && pullPx === 0}
        >
          <span
            className="ii1-feed__pull-spinner"
            style={{ opacity: loadingFeed ? 1 : pullProgress }}
          />
          {loadingFeed ? (
            <p className="ii1-feed__loading-copy">
              {awaitingPosted ? "Loading your post…" : "Loading feed…"}
            </p>
          ) : null}
        </div>
      ) : null}
      {loadingFeed && posts.length === 0 ? (
        <div className="ii1-feed__skeleton" aria-hidden />
      ) : null}
      <div className="ii1-feed__list" role="list">
        {posts.map((post) => {
          const realId = post.id.startsWith("repost:")
            ? post.id.split(":").slice(2).join(":")
            : post.id;
          return (
            <Ii1FeedItemBoundary key={post.id} itemId={post.id}>
              <div id={`ii1-post-${post.id}`}>
                <Ii1PostCard
                  post={post}
                  feedContext={feedContext}
                  profileHandle={profileHandle}
                  viewerHandle={viewerHandle}
                  viewerTimeMachineMark={viewerTimeMachineMark}
                  viewerSignedIn={viewerSignedIn}
                  onDelete={onDelete}
                  liked={likedIds.has(realId)}
                  saved={savedIds.has(realId)}
                  reposted={repostedIds.has(realId)}
                  onLike={(on) => void toggleEngagement("like", realId, on)}
                  onSave={(on) => void toggleEngagement("save", realId, on)}
                  onRepost={(on) => void toggleRepost(realId, on)}
                  onProcessContinued={({ momentId, processStamps }) => {
                    bumpProcessContinued(momentId, processStamps);
                  }}
                  onOpenImmersive={() => setExpandedPostId(post.id)}
                />
              </div>
            </Ii1FeedItemBoundary>
          );
        })}
      </div>
      <Ii1PostSheet
        open={Boolean(expandedPost)}
        post={expandedPost}
        onClose={() => setExpandedPostId(null)}
        engagementProps={(postId) => engagementPropsForPost(postId)}
        viewerSignedIn={viewerSignedIn}
        viewerHandle={viewerHandle}
        feedContext={feedContext}
        profileHandle={profileHandle}
      />
    </div>
  );
}
