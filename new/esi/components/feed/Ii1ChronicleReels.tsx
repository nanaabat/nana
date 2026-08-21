"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Ii1ForkActionIcon,
  Ii1HeartIcon,
  Ii1ShareIcon,
} from "@/components/feed/Ii1ActionIcons";
import { Ii1ProcessViewer } from "@/components/feed/Ii1ProcessViewer";
import { Ii1ShareMenu } from "@/components/feed/Ii1ShareMenu";
import { ForkVaultModal } from "@/components/projects/ForkVaultModal";
import { onHardNavClick } from "@/lib/nav/hard-navigate";
import {
  clampProcessStamps,
  filledStepIndicesOnType,
  latestFilledStepOnType,
  primaryProcessFace,
  resolveProcessCursor,
  type Ii1Post,
} from "@/lib/morpho/post-formats";
import { requireEngagementSignedIn, softRailCount } from "@/lib/social/ii1-engagement-rail";

type Props = {
  posts: Ii1Post[];
  viewerHandle?: string | null;
  viewerSignedIn?: boolean;
  initialLikedIds?: string[];
  initialSavedIds?: string[];
  initialRepostedIds?: string[];
};

const IMAGE_MOMENT_MS = 1600;

function realMomentId(postId: string): string {
  return postId.startsWith("repost:") ? postId.split(":").slice(2).join(":") : postId;
}

function ReelSlide({
  post,
  active,
  liked,
  likeCount,
  viewerSignedIn,
  onToggleLove,
  onOpenImmersive,
  onOpenShare,
  onOpenFork,
}: {
  post: Ii1Post;
  active: boolean;
  liked: boolean;
  likeCount: number;
  viewerSignedIn: boolean;
  onToggleLove: () => void;
  onOpenImmersive: () => void;
  onOpenShare: () => void;
  onOpenFork: () => void;
}) {
  const stamps = useMemo(() => clampProcessStamps(post.process), [post.process]);
  const filledSteps = useMemo(() => filledStepIndicesOnType(stamps, 0), [stamps]);
  const [stepIndex, setStepIndex] = useState(() => latestFilledStepOnType(stamps, 0));
  const [muted, setMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setStepIndex(latestFilledStepOnType(stamps, 0));
  }, [post.id, stamps]);

  const cursor = resolveProcessCursor(stamps, stepIndex, 0);
  const face = cursor?.media ?? primaryProcessFace(post.process) ?? post.main;
  const mediaUrl = face?.url || post.main.url || "";
  const mediaKind = face?.mediaKind || post.mediaKind;
  const handle = post.author?.handle;
  const oneLine = (post.projectTitle || post.caption || "").trim().slice(0, 72);
  const chronicleHref = post.projectId
    ? `/projects/${encodeURIComponent(post.projectId)}#chronicle`
    : null;
  const profileHref = handle ? `/u/${encodeURIComponent(handle)}` : null;
  const loveLabel = softRailCount(likeCount);
  const canFork = Boolean(post.projectId) && !post.id.startsWith("ii1-demo-");
  const showFilm = filledSteps.length > 1;

  function advanceMoment() {
    if (filledSteps.length < 2) return;
    setStepIndex((prev) => {
      const i = filledSteps.indexOf(prev);
      const nextI = i < 0 ? 0 : (i + 1) % filledSteps.length;
      return filledSteps[nextI]!;
    });
  }

  // Auto-play image moments while this reel is active.
  useEffect(() => {
    if (!active) return;
    if (filledSteps.length < 2) return;
    if (mediaKind === "video") return;
    const id = window.setInterval(() => {
      setStepIndex((prev) => {
        const i = filledSteps.indexOf(prev);
        const nextI = i < 0 ? 0 : (i + 1) % filledSteps.length;
        return filledSteps[nextI]!;
      });
    }, IMAGE_MOMENT_MS);
    return () => window.clearInterval(id);
  }, [active, filledSteps, mediaKind, post.id]);

  // Play / pause video for the active reel + moment.
  useEffect(() => {
    const el = videoRef.current;
    if (!el || mediaKind !== "video") return;
    el.muted = muted;
    if (!active) {
      el.pause();
      return;
    }
    const play = el.play();
    if (play && typeof play.catch === "function") {
      play.catch(() => {
        el.muted = true;
        setMuted(true);
        void el.play().catch(() => undefined);
      });
    }
  }, [active, mediaKind, mediaUrl, muted, stepIndex]);

  function openPrimary() {
    if (chronicleHref) {
      window.location.assign(chronicleHref);
      return;
    }
    onOpenImmersive();
  }

  return (
    <article className="ii1-chron-reels__slide" role="listitem">
      <div className="ii1-chron-reels__card">
        <div
          className="ii1-chron-reels__stage"
          role="button"
          tabIndex={0}
          aria-label={chronicleHref ? "Open Chronicle" : "Open process"}
          onClick={openPrimary}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              openPrimary();
            }
          }}
        >
          {mediaUrl ? (
            mediaKind === "video" ? (
              <video
                ref={videoRef}
                key={mediaUrl}
                className="ii1-chron-reels__media"
                src={mediaUrl}
                playsInline
                muted={muted}
                preload="metadata"
                disablePictureInPicture
                onEnded={() => {
                  if (filledSteps.length > 1) advanceMoment();
                  else if (videoRef.current) {
                    videoRef.current.currentTime = 0;
                    void videoRef.current.play().catch(() => undefined);
                  }
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  setMuted((m) => !m);
                }}
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="ii1-chron-reels__media" src={mediaUrl} alt="" />
            )
          ) : (
            <div className="ii1-chron-reels__placeholder" aria-hidden />
          )}
          <div className="ii1-chron-reels__veil" aria-hidden />
        </div>

        {showFilm ? (
          <div className="ii1-chron-reels__film" aria-label="Moments">
            {filledSteps.map((step) => {
              const thumb =
                resolveProcessCursor(stamps, step, 0)?.media?.url ||
                stamps[step]?.face?.url ||
                mediaUrl;
              return (
                <button
                  key={step}
                  type="button"
                  className={`ii1-chron-reels__frame${step === stepIndex ? " is-on" : ""}`}
                  aria-label={`Moment ${step + 1}`}
                  aria-pressed={step === stepIndex}
                  onClick={(e) => {
                    e.stopPropagation();
                    setStepIndex(step);
                  }}
                >
                  {thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thumb} alt="" />
                  ) : (
                    <span />
                  )}
                </button>
              );
            })}
          </div>
        ) : null}

        <div className="ii1-chron-reels__chrome">
          {profileHref ? (
            <Link
              href={profileHref}
              className="ii1-chron-reels__author"
              onClick={(e) => onHardNavClick(profileHref, e)}
            >
              <span className="ii1-chron-reels__avatar" aria-hidden>
                {post.author?.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={post.author.avatarUrl} alt="" />
                ) : (
                  (handle || "?").slice(0, 1).toUpperCase()
                )}
              </span>
              <span className="ii1-chron-reels__meta">
                <strong>@{handle}</strong>
                {oneLine ? <span>{oneLine}</span> : null}
              </span>
            </Link>
          ) : oneLine ? (
            <p className="ii1-chron-reels__oneline">{oneLine}</p>
          ) : null}

          {chronicleHref ? (
            <Link
              href={chronicleHref}
              className="ii1-chron-reels__quiet"
              onClick={(e) => onHardNavClick(chronicleHref, e)}
            >
              Chronicle
            </Link>
          ) : null}
        </div>

        <aside className="ii1-chron-reels__rail" aria-label="Post actions">
          <button
            type="button"
            className={`ii1-chron-reels__rail-btn${liked ? " is-on" : ""}`}
            aria-pressed={liked}
            aria-label="Love"
            onClick={onToggleLove}
          >
            <Ii1HeartIcon filled={liked} />
            {loveLabel ? <small>{loveLabel}</small> : <small>Love</small>}
          </button>
          <button
            type="button"
            className="ii1-chron-reels__rail-btn"
            aria-label="Share"
            onClick={onOpenShare}
          >
            <Ii1ShareIcon />
            <small>Share</small>
          </button>
          {canFork ? (
            <button
              type="button"
              className="ii1-chron-reels__rail-btn"
              aria-label="Fork vault"
              onClick={() => {
                if (
                  !requireEngagementSignedIn(
                    viewerSignedIn,
                    chronicleHref || "/explore/discover",
                  )
                ) {
                  return;
                }
                onOpenFork();
              }}
            >
              <Ii1ForkActionIcon />
              <small>{softRailCount(post.forks) ?? "Fork"}</small>
            </button>
          ) : null}
        </aside>
      </div>
    </article>
  );
}

export function Ii1ChronicleReels({
  posts,
  viewerSignedIn = false,
  initialLikedIds = [],
  initialSavedIds = [],
  initialRepostedIds = [],
}: Props) {
  const router = useRouter();
  const rootRef = useRef<HTMLElement | null>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [likedIds, setLikedIds] = useState(() => new Set(initialLikedIds));
  const [savedIds, setSavedIds] = useState(() => new Set(initialSavedIds));
  const [repostedIds, setRepostedIds] = useState(() => new Set(initialRepostedIds));
  const [likeCounts, setLikeCounts] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    for (const p of posts) map[p.id] = p.likes ?? 0;
    return map;
  });
  const [immersivePost, setImmersivePost] = useState<Ii1Post | null>(null);
  const [sharePost, setSharePost] = useState<Ii1Post | null>(null);
  const [forkPost, setForkPost] = useState<Ii1Post | null>(null);
  const [activeId, setActiveId] = useState<string | null>(posts[0]?.id ?? null);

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
    const map: Record<string, number> = {};
    for (const p of posts) map[p.id] = p.likes ?? 0;
    setLikeCounts(map);
    setActiveId(posts[0]?.id ?? null);
  }, [posts]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    function syncHeight() {
      if (!el) return;
      const h = Math.max(1, Math.floor(el.clientHeight));
      el.style.setProperty("--chron-slide-h", `${h}px`);
    }
    syncHeight();
    const ro = new ResizeObserver(syncHeight);
    ro.observe(el);
    if (rootRef.current) ro.observe(rootRef.current);
    window.addEventListener("resize", syncHeight);
    // Layout settles after fonts / nav paint.
    const t = window.setTimeout(syncHeight, 80);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", syncHeight);
      window.clearTimeout(t);
    };
  }, [posts.length]);

  async function toggleLove(post: Ii1Post) {
    const id = realMomentId(post.id);
    if (!requireEngagementSignedIn(viewerSignedIn, "/explore/discover")) return;
    const next = !likedIds.has(id);
    setLikedIds((prev) => {
      const n = new Set(prev);
      if (next) n.add(id);
      else n.delete(id);
      return n;
    });
    setLikeCounts((prev) => ({
      ...prev,
      [post.id]: Math.max(0, (prev[post.id] ?? post.likes ?? 0) + (next ? 1 : -1)),
    }));
    try {
      await fetch("/api/ii1/engagement", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "like", targetId: id, on: next }),
      });
    } catch {
      /* optimistic */
    }
  }

  function engagementPropsFor(postId: string) {
    const id = realMomentId(postId);
    return {
      liked: likedIds.has(id),
      saved: savedIds.has(id),
      reposted: repostedIds.has(id),
      onLike: (on: boolean) => {
        setLikedIds((prev) => {
          const n = new Set(prev);
          if (on) n.add(id);
          else n.delete(id);
          return n;
        });
      },
      onSave: (on: boolean) => {
        setSavedIds((prev) => {
          const n = new Set(prev);
          if (on) n.add(id);
          else n.delete(id);
          return n;
        });
      },
      onRepost: (on: boolean) => {
        setRepostedIds((prev) => {
          const n = new Set(prev);
          if (on) n.add(id);
          else n.delete(id);
          return n;
        });
      },
    };
  }

  if (posts.length === 0) {
    return (
      <section className="ii1-chron-reels ii1-chron-reels--empty" aria-label="Chronicle">
        <p className="ii1-chron-reels__empty-title">No public Chronicles yet</p>
        <p className="ii1-chron-reels__empty-body">
          When designers attach a vault to process, those projects appear here.
        </p>
      </section>
    );
  }

  const shareHandle = sharePost?.author?.handle ?? "";

  return (
    <section
      ref={rootRef}
      className="ii1-chron-reels ii1-chron-reels--reels"
      aria-label="Chronicle"
    >
      <div
        ref={scrollerRef}
        className="ii1-chron-reels__scroller"
        role="list"
        onScroll={(e) => {
          const root = e.currentTarget;
          const slides = Array.from(root.querySelectorAll<HTMLElement>(".ii1-chron-reels__slide"));
          const mid = root.scrollTop + root.clientHeight / 2;
          let bestId = posts[0]?.id ?? null;
          let bestDist = Number.POSITIVE_INFINITY;
          for (let i = 0; i < slides.length; i++) {
            const el = slides[i]!;
            const post = posts[i];
            if (!post) continue;
            const center = el.offsetTop + el.clientHeight / 2;
            const dist = Math.abs(center - mid);
            if (dist < bestDist) {
              bestDist = dist;
              bestId = post.id;
            }
          }
          if (bestId && bestId !== activeId) setActiveId(bestId);
        }}
      >
        {posts.map((post) => {
          const id = realMomentId(post.id);
          return (
            <ReelSlide
              key={post.id}
              post={post}
              active={post.id === activeId}
              liked={likedIds.has(id)}
              likeCount={likeCounts[post.id] ?? post.likes ?? 0}
              viewerSignedIn={viewerSignedIn}
              onToggleLove={() => void toggleLove(post)}
              onOpenImmersive={() => setImmersivePost(post)}
              onOpenShare={() => setSharePost(post)}
              onOpenFork={() => setForkPost(post)}
            />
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

      {sharePost && shareHandle ? (
        <Ii1ShareMenu
          handle={shareHandle}
          postId={sharePost.id}
          caption={sharePost.caption}
          mediaUrl={sharePost.main.url || undefined}
          open
          onClose={() => setSharePost(null)}
          viewerSignedIn={viewerSignedIn}
          loginNext="/explore/discover"
        />
      ) : null}

      {forkPost?.projectId ? (
        <ForkVaultModal
          open
          onClose={() => setForkPost(null)}
          parentProjectId={forkPost.projectId}
          parentTitle={forkPost.projectTitle || forkPost.caption || "Chronicle"}
          onForked={(id) => {
            setForkPost(null);
            router.push(`/projects/${id}?forked=1#chronicle`);
          }}
        />
      ) : null}
    </section>
  );
}
