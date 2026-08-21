"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Ii1HeartIcon,
  Ii1ShareIcon,
} from "@/components/feed/Ii1ActionIcons";
import { Ii1FeedVideo } from "@/components/feed/Ii1FeedVideo";
import { Ii1ProcessViewer } from "@/components/feed/Ii1ProcessViewer";
import { Ii1ShareMenu } from "@/components/feed/Ii1ShareMenu";
import { ForkVaultModal } from "@/components/projects/ForkVaultModal";
import { ForkIcon } from "@/components/icons/ForkZipIcons";
import { onHardNavClick } from "@/lib/nav/hard-navigate";
import {
  clampProcessStamps,
  latestFilledStepOnType,
  nextFilledStepOnType,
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

function ChronicleGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="4.5" y="5" width="15" height="14" rx="0" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M8 9.5h8M8 12.5h5M8 15.5h6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="16.5" cy="15.5" r="1.25" fill="currentColor" />
    </svg>
  );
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
  const [stepIndex, setStepIndex] = useState(() => latestFilledStepOnType(stamps, 0));

  useEffect(() => {
    setStepIndex(latestFilledStepOnType(stamps, 0));
  }, [post.id, stamps]);

  const cursor = resolveProcessCursor(stamps, stepIndex, 0);
  const face = cursor?.media ?? primaryProcessFace(post.process) ?? post.main;
  const mediaUrl = face?.url || post.main.url || "";
  const mediaKind = face?.mediaKind || post.mediaKind;
  const handle = post.author?.handle;
  const displayName = (post.author?.displayName || handle || "Member").trim();
  const chronicleHref = post.projectId
    ? `/projects/${encodeURIComponent(post.projectId)}#chronicle`
    : null;
  const profileHref = handle ? `/u/${encodeURIComponent(handle)}` : null;
  const loveLabel = softRailCount(likeCount) ?? "Love";
  const stepCount = Math.max(1, stamps.length);

  return (
    <article className="ii1-chron-reels__slide" role="listitem">
      <button
        type="button"
        className="ii1-chron-reels__stage"
        aria-label="Open process"
        onClick={onOpenImmersive}
      >
        {mediaUrl ? (
          mediaKind === "video" ? (
            <Ii1FeedVideo
              src={mediaUrl}
              className="ii1-chron-reels__media"
              active={active}
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="ii1-chron-reels__media" src={mediaUrl} alt="" />
          )
        ) : (
          <div className="ii1-chron-reels__placeholder" aria-hidden>
            <ChronicleGlyph />
          </div>
        )}
        <div className="ii1-chron-reels__veil" aria-hidden />
      </button>

      {stepCount > 1 ? (
        <div className="ii1-chron-reels__scrub" aria-label="Moments">
          <button
            type="button"
            className="ii1-chron-reels__scrub-btn"
            aria-label="Previous moment"
            onClick={(e) => {
              e.stopPropagation();
              const next = nextFilledStepOnType(stamps, 0, stepIndex, -1, false);
              if (next != null) setStepIndex(next);
            }}
          >
            ‹
          </button>
          <div className="ii1-chron-reels__dots" aria-hidden>
            {Array.from({ length: Math.min(stepCount, 12) }, (_, i) => (
              <span
                key={i}
                className={`ii1-chron-reels__dot${i === Math.min(stepIndex, 11) ? " is-on" : ""}`}
              />
            ))}
          </div>
          <button
            type="button"
            className="ii1-chron-reels__scrub-btn"
            aria-label="Next moment"
            onClick={(e) => {
              e.stopPropagation();
              const next = nextFilledStepOnType(stamps, 0, stepIndex, 1, false);
              if (next != null) setStepIndex(next);
            }}
          >
            ›
          </button>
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
                displayName.slice(0, 1).toUpperCase()
              )}
            </span>
            <span className="ii1-chron-reels__author-meta">
              <strong>{displayName}</strong>
              {handle ? <span>@{handle}</span> : null}
            </span>
          </Link>
        ) : null}

        <h2 className="ii1-chron-reels__title">
          {(post.projectTitle || post.caption || "Chronicle").slice(0, 96)}
        </h2>
        {post.caption && post.caption !== post.projectTitle ? (
          <p className="ii1-chron-reels__caption">{post.caption.slice(0, 160)}</p>
        ) : null}
        <p className="ii1-chron-reels__cad-note">
          Vault Chronicle{post.projectId ? " · CAD on fork" : ""}
        </p>

        <div className="ii1-chron-reels__actions">
          {chronicleHref ? (
            <Link
              href={chronicleHref}
              className="ii1-chron-reels__btn ii1-chron-reels__btn--primary"
              onClick={(e) => onHardNavClick(chronicleHref, e)}
            >
              <ChronicleGlyph />
              Chronicle
            </Link>
          ) : null}
          {post.projectId && !post.id.startsWith("ii1-demo-") ? (
            <button
              type="button"
              className="ii1-chron-reels__btn"
              aria-label="Fork vault and CAD"
              onClick={() => {
                if (
                  !requireEngagementSignedIn(
                    viewerSignedIn,
                    chronicleHref || `/explore/discover`,
                  )
                ) {
                  return;
                }
                onOpenFork();
              }}
            >
              <ForkIcon size={18} />
              Fork
              {(post.forks ?? 0) > 0 ? <span>{softRailCount(post.forks)}</span> : null}
            </button>
          ) : null}
        </div>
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
          <small>{loveLabel}</small>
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
        <button
          type="button"
          className="ii1-chron-reels__rail-btn"
          aria-label="Open full process"
          onClick={onOpenImmersive}
        >
          <span className="ii1-chron-reels__expand" aria-hidden>
            ⤢
          </span>
          <small>Open</small>
        </button>
      </aside>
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

  async function toggleLove(post: Ii1Post) {
    const realId = post.id.startsWith("repost:")
      ? post.id.split(":").slice(2).join(":")
      : post.id;
    if (!requireEngagementSignedIn(viewerSignedIn, `/explore/discover`)) return;
    const next = !likedIds.has(realId);
    setLikedIds((prev) => {
      const n = new Set(prev);
      if (next) n.add(realId);
      else n.delete(realId);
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
        body: JSON.stringify({ kind: "like", targetId: realId, on: next }),
      });
    } catch {
      /* optimistic */
    }
  }

  function engagementPropsFor(postId: string) {
    const realId = postId.startsWith("repost:") ? postId.split(":").slice(2).join(":") : postId;
    return {
      liked: likedIds.has(realId),
      saved: savedIds.has(realId),
      reposted: repostedIds.has(realId),
      onLike: (on: boolean) => {
        setLikedIds((prev) => {
          const n = new Set(prev);
          if (on) n.add(realId);
          else n.delete(realId);
          return n;
        });
      },
      onSave: (on: boolean) => {
        setSavedIds((prev) => {
          const n = new Set(prev);
          if (on) n.add(realId);
          else n.delete(realId);
          return n;
        });
      },
      onRepost: (on: boolean) => {
        setRepostedIds((prev) => {
          const n = new Set(prev);
          if (on) n.add(realId);
          else n.delete(realId);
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
          When designers attach a vault to process, those projects appear here. Open Chronicle or
          Fork to take the project and its CAD.
        </p>
      </section>
    );
  }

  const shareHandle = sharePost?.author?.handle ?? "";

  return (
    <section className="ii1-chron-reels ii1-chron-reels--reels" aria-label="Chronicle projects">
      <div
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
          const realId = post.id.startsWith("repost:")
            ? post.id.split(":").slice(2).join(":")
            : post.id;
          return (
            <ReelSlide
              key={post.id}
              post={post}
              active={post.id === activeId}
              liked={likedIds.has(realId)}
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
