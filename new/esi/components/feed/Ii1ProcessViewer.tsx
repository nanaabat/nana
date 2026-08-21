"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { onHardNavClick } from "@/lib/nav/hard-navigate";
import { Ii1EngagementRail } from "@/components/feed/Ii1EngagementRail";
import { Ii1CommentsSheet } from "@/components/feed/Ii1CommentsSheet";
import { Ii1FeedVideo } from "@/components/feed/Ii1FeedVideo";
import { Ii1ProcessMatrix } from "@/components/feed/Ii1ProcessMatrix";
import { Ii1ShareMenu } from "@/components/feed/Ii1ShareMenu";
import { Ii1TriptychStage } from "@/components/feed/Ii1TriptychStage";
import { ForkVaultModal } from "@/components/projects/ForkVaultModal";
import { ZipVaultModal } from "@/components/projects/ZipVaultModal";
import { momentsToIi1Posts } from "@/lib/morpho/moment-to-ii1";
import { filledTriptychPanes, triptychCellsAtStep, unitFrac } from "@/lib/morpho/triptych-layout";
import { focalForLook, ii1FocalStyle } from "@/lib/morpho/media-focal";
import {
  II1_ASPECT_RATIO,
  II1_BRAND,
  clampProcessStamps,
  filledStepIndicesOnType,
  ii1AspectIsWide,
  latestFilledStepOnType,
  nextFilledStepOnType,
  primaryProcessFace,
  processTypeCount,
  resolveProcessCursor,
  showProcessMatrix,
  type Ii1Post,
} from "@/lib/morpho/post-formats";
import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";
import { requireEngagementSignedIn } from "@/lib/social/ii1-engagement-rail";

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
  seedPost: Ii1Post | null;
  onClose: () => void;
  engagementProps?: (postId: string) => Engagement;
  /** Open comments when the viewer mounts (hash deep links). */
  initialCommentsOpen?: boolean;
  viewerSignedIn?: boolean;
};

function feedItemToMoment(item: ExploreFeedItem) {
  return {
    id: item.id,
    kind: item.kind,
    visibility: item.visibility,
    caption: item.caption,
    createdAt: item.createdAt,
    mediaUrl: item.mediaUrl,
    mediaKind: item.mediaKind,
    projectId: item.projectId,
    processStamps: item.processStamps,
    likes: item.likes,
    saves: item.saves,
    reposts: item.reposts,
    forks: item.forks,
    comments: item.comments,
    author: item.author,
  };
}

function mediaFit(aspect: Ii1Post["aspect"]): "cover" | "contain" {
  if (ii1AspectIsWide(aspect)) return "contain";
  return "cover";
}

function ImmersiveSlide({
  post,
  active,
  onOpenComments,
  onOpenShare,
  onOpenFork,
  onOpenZip,
  localLiked,
  localSaved,
  onToggleLike,
  onToggleSave,
}: {
  post: Ii1Post;
  active: boolean;
  onOpenComments: () => void;
  onOpenShare: () => void;
  onOpenFork: () => void;
  onOpenZip: () => void;
  localLiked: boolean;
  localSaved: boolean;
  onToggleLike: () => void;
  onToggleSave: () => void;
}) {
  const stamps = useMemo(() => clampProcessStamps(post.process), [post.process]);
  const typeCount = processTypeCount(stamps);
  const matrixVisible = showProcessMatrix(stamps);
  const [stepIndex, setStepIndex] = useState(() => latestFilledStepOnType(stamps, 0));
  const [typeIndex, setTypeIndex] = useState(0);
  /** Off until Play; auto-start was wrapping latest→first and looked broken. */
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    setStepIndex(latestFilledStepOnType(stamps, 0));
    setTypeIndex(0);
    setPlaying(false);
    // Reset cursor when switching posts in the immersive stack.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional post-id reset
  }, [post.id]);

  const activeType = Math.max(0, Math.min(Math.max(typeCount, 1) - 1, typeIndex));
  const cursor = resolveProcessCursor(stamps, stepIndex, activeType);
  const safeStep = cursor?.step ?? Math.max(0, Math.min(stamps.length - 1, stepIndex));
  const safeType = activeType;
  const filledOnType = filledStepIndicesOnType(stamps, safeType);

  useEffect(() => {
    if (!active || !playing || filledOnType.length < 2) return;
    const id = window.setInterval(() => {
      setStepIndex((prev) => {
        const next = nextFilledStepOnType(stamps, safeType, prev, 1, true);
        return next ?? prev;
      });
    }, 900);
    return () => window.clearInterval(id);
  }, [active, playing, filledOnType.length, safeType, stamps]);

  const face = cursor?.media ?? primaryProcessFace(post.process);
  const mediaUrl = face?.url || post.main.url || "";
  const mediaKind = face?.mediaKind || post.mediaKind;
  const fit = mediaFit(post.aspect);
  const handle = post.author?.handle;
  const displayName = (post.author?.displayName || handle || "Member").trim();
  const frac = unitFrac(post.aspect);
  const stageStyle = {
    "--ii1-aspect": II1_ASPECT_RATIO[post.aspect],
    "--ii1-aw": String(frac.w),
    "--ii1-ah": String(frac.h),
  } as CSSProperties;
  const triptychCells = triptychCellsAtStep(stamps, safeStep, typeCount);
  const showCollage = filledTriptychPanes(triptychCells).length >= 2;

  function selectStep(index: number) {
    setPlaying(false);
    const resolved = resolveProcessCursor(stamps, index, safeType);
    setStepIndex(resolved?.step ?? index);
  }

  function selectType(index: number) {
    setPlaying(false);
    const clamped = Math.max(0, Math.min(typeCount - 1, index));
    setTypeIndex(clamped);
    const resolved = resolveProcessCursor(stamps, stepIndex, clamped);
    if (resolved) setStepIndex(resolved.step);
  }

  function selectCell(step: number, type: number) {
    setPlaying(false);
    setTypeIndex(Math.max(0, Math.min(typeCount - 1, type)));
    const resolved = resolveProcessCursor(stamps, step, type);
    setStepIndex(resolved?.step ?? step);
  }

  function nudgeStep(direction: 1 | -1) {
    setPlaying(false);
    const next = nextFilledStepOnType(stamps, safeType, safeStep, direction, false);
    if (next == null) return;
    setStepIndex(next);
  }

  function nudgeType(direction: 1 | -1) {
    if (typeCount < 2) return;
    setPlaying(false);
    const next = Math.max(0, Math.min(typeCount - 1, typeIndex + direction));
    if (next === typeIndex) return;
    selectType(next);
  }

  const stageMedia = showCollage ? (
    <div className="ii1-immersive__stage ii1-immersive__stage--triptych">
      <Ii1TriptychStage
        cells={triptychCells}
        aspect={post.aspect}
        collage={post.collage}
        keepEmpty={false}
        mediaFit="cover"
        activeLane={safeType}
        onSelectLane={selectType}
        stepIndex={safeStep}
      />
    </div>
  ) : (
    <div className="ii1-immersive__stage">
      {mediaUrl ? (
        mediaKind === "video" ? (
          <Ii1FeedVideo
            src={mediaUrl}
            className="ii1-immersive__media"
            active={active}
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={mediaUrl}
            alt=""
            className="ii1-immersive__media"
            style={face ? ii1FocalStyle(focalForLook(face, "single")) : undefined}
          />
        )
      ) : (
        <div className="ii1-immersive__placeholder">
          <span>{II1_BRAND.mark}</span>
          <strong>{post.caption || "Moment"}</strong>
        </div>
      )}
    </div>
  );

  return (
    <section
      className={`ii1-immersive__slide ii1-immersive__slide--${post.aspect} ii1-immersive__slide--fit-${fit}`}
      style={stageStyle}
    >
      {matrixVisible ? (
        <Ii1ProcessMatrix
          stamps={stamps}
          stepIndex={safeStep}
          typeIndex={safeType}
          playing={playing && active}
          variant="immersive"
          look={showCollage ? "matrix" : "single"}
          onSelectStep={selectStep}
          onSelectType={selectType}
          onSelectCell={selectCell}
          onNudgeStep={nudgeStep}
          onNudgeType={nudgeType}
          onTogglePlay={() => setPlaying((p) => !p)}
        >
          {stageMedia}
        </Ii1ProcessMatrix>
      ) : (
        stageMedia
      )}

      <div className="ii1-immersive__chrome">
        <div className="ii1-immersive__meta">
          <Link href="/explore" className="ii1-immersive__mark" aria-label="II.I feed">
            {II1_BRAND.mark}
          </Link>
          {handle ? (
            <a
              href={`/u/${encodeURIComponent(handle)}`}
              className="ii1-immersive__author"
              onClick={(e) => onHardNavClick(`/u/${encodeURIComponent(handle)}`, e)}
            >
              <strong>{displayName}</strong>
              <span>@{handle}</span>
            </a>
          ) : null}
          {post.caption ? <p className="ii1-immersive__caption">{post.caption}</p> : null}
          {post.projectId && !post.id.startsWith("ii1-demo-") ? (
            <div className="ii1-immersive__chronicle-row">
              <Link
                href={`/projects/${encodeURIComponent(post.projectId)}#chronicle`}
                className="ii1-immersive__chronicle-btn"
                onClick={(e) =>
                  onHardNavClick(`/projects/${encodeURIComponent(post.projectId!)}#chronicle`, e)
                }
              >
                Chronicle
              </Link>
              <Link href={`/echo/seals?vault_id=${encodeURIComponent(post.projectId)}`}>
                Seals
              </Link>
            </div>
          ) : null}
        </div>

        <Ii1EngagementRail
          variant="immersive"
          liked={localLiked}
          saved={localSaved}
          likeCount={post.likes ?? 0}
          commentCount={post.comments ?? 0}
          saveCount={post.saves ?? 0}
          forkCount={post.forks ?? 0}
          hideCounts={false}
          commentsEnabled={!post.id.startsWith("ii1-demo-")}
          canFork={Boolean(post.projectId) && !post.id.startsWith("ii1-demo-")}
          canZip={Boolean(post.viewerForkProjectId)}
          leading={
            handle ? (
              <a
                href={`/u/${encodeURIComponent(handle)}`}
                className="ii1-immersive__avatar"
                aria-label={`@${handle} profile`}
                onClick={(e) => onHardNavClick(`/u/${encodeURIComponent(handle)}`, e)}
              >
                {post.author?.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={post.author.avatarUrl} alt="" />
                ) : (
                  <span>{handle.slice(0, 1).toUpperCase()}</span>
                )}
              </a>
            ) : null
          }
          onLove={onToggleLike}
          onComment={onOpenComments}
          onShare={onOpenShare}
          onSave={onToggleSave}
          onFork={onOpenFork}
          onZip={onOpenZip}
        />
      </div>
    </section>
  );
}

export function Ii1ProcessViewer({
  open,
  seedPost,
  onClose,
  engagementProps,
  initialCommentsOpen = false,
  viewerSignedIn = false,
}: Props) {
  const router = useRouter();
  const [similar, setSimilar] = useState<Ii1Post[]>([]);
  const [loading, setLoading] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [forkOpen, setForkOpen] = useState(false);
  const [zipOpen, setZipOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [likedMap, setLikedMap] = useState<Record<string, boolean>>({});
  const [savedMap, setSavedMap] = useState<Record<string, boolean>>({});
  const [repostedMap, setRepostedMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!open || !seedPost) {
      setSimilar([]);
      return;
    }
    setActiveId(seedPost.id);
    setCommentsOpen(Boolean(initialCommentsOpen));
    const eng = engagementProps?.(seedPost.id);
    setLikedMap({ [seedPost.id]: Boolean(eng?.liked) });
    setSavedMap({ [seedPost.id]: Boolean(eng?.saved) });
    setRepostedMap({ [seedPost.id]: Boolean(eng?.reposted) });

    let cancelled = false;
    setLoading(true);
    void (async () => {
      try {
        const res = await fetch(`/api/explore/similar?id=${encodeURIComponent(seedPost.id)}`, {
          credentials: "include",
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { similar?: ExploreFeedItem[] };
        const items = Array.isArray(data.similar) ? data.similar : [];
        const withAuthors = momentsToIi1Posts(items.map(feedItemToMoment));
        if (!cancelled) setSimilar(withAuthors);
      } catch {
        if (!cancelled) setSimilar([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // engagementProps is read once when the seed opens; avoid refetch loops
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seed open only
  }, [open, seedPost?.id, initialCommentsOpen]);

  const stack = useMemo(() => {
    if (!seedPost) return [];
    const rest = similar.filter((p) => p.id !== seedPost.id);
    return [seedPost, ...rest];
  }, [seedPost, similar]);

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

  async function toggleEngagement(kind: "like" | "save", postId: string, next: boolean) {
    if (!requireEngagementSignedIn(viewerSignedIn, loginNextFor(postId))) return;
    const eng = engagementProps?.(postId);
    if (kind === "like") {
      setLikedMap((m) => ({ ...m, [postId]: next }));
      eng?.onLike?.(next);
    } else {
      setSavedMap((m) => ({ ...m, [postId]: next }));
      eng?.onSave?.(next);
    }
    if (eng?.onLike || eng?.onSave) return;
    if (postId.startsWith("ii1-demo-")) return;
    try {
      await fetch("/api/ii1/engagement", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, targetId: postId, on: next }),
      });
    } catch {
      /* optimistic; failure rarely visible */
    }
  }

  async function toggleRepost(postId: string, next: boolean) {
    if (!requireEngagementSignedIn(viewerSignedIn, loginNextFor(postId))) return;
    const eng = engagementProps?.(postId);
    setRepostedMap((m) => ({ ...m, [postId]: next }));
    eng?.onRepost?.(next);
    if (eng?.onRepost) return;
    if (postId.startsWith("ii1-demo-")) return;
    try {
      await fetch("/api/ii1/repost", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetId: postId, on: next }),
      });
    } catch {
      /* optimistic; failure rarely visible */
    }
  }

  function loginNextFor(postId: string): string {
    if (typeof window === "undefined") return "/explore";
    const handle =
      stack.find((p) => p.id === postId)?.author?.handle ||
      seedPost?.author?.handle ||
      "";
    const hash = `#ii1-post-${postId}`;
    if (handle) return `/u/${encodeURIComponent(handle)}${hash}`;
    return `${window.location.pathname}${window.location.search}${hash}`;
  }

  if (!open || !seedPost) return null;

  const focusPost = stack.find((p) => p.id === activeId) ?? seedPost;
  const commentTargetId =
    focusPost.repostOf?.targetId ?? focusPost.likedOf?.targetId ?? focusPost.id;
  const commentsEnabled = !commentTargetId.startsWith("ii1-demo-");
  const shareHandle = focusPost.author?.handle ?? "";

  return (
    <div
      className="ii1-immersive"
      role="dialog"
      aria-modal="true"
      aria-label="Post viewer"
    >
      <header className="ii1-immersive__top">
        <button
          type="button"
          className="ii1-immersive__back"
          onClick={onClose}
          aria-label="Close"
        >
          ←
        </button>
          <Link href="/explore" className="ii1-immersive__title" aria-label="II.I feed">
            {II1_BRAND.mark}
          </Link>
        <span className="ii1-immersive__spacer" />
      </header>

      <div
        className="ii1-immersive__scroller"
        onScroll={(e) => {
          const root = e.currentTarget;
          const slides = Array.from(root.querySelectorAll<HTMLElement>(".ii1-immersive__slide"));
          const mid = root.scrollTop + root.clientHeight / 2;
          let bestId = seedPost.id;
          let bestDist = Number.POSITIVE_INFINITY;
          for (let i = 0; i < slides.length; i++) {
            const el = slides[i]!;
            const post = stack[i];
            if (!post) continue;
            const center = el.offsetTop + el.offsetHeight / 2;
            const dist = Math.abs(center - mid);
            if (dist < bestDist) {
              bestDist = dist;
              bestId = post.id;
            }
          }
          if (bestId !== activeId) setActiveId(bestId);
        }}
      >
        {stack.map((post, index) => {
          const liked = likedMap[post.id] ?? Boolean(engagementProps?.(post.id)?.liked);
          const saved = savedMap[post.id] ?? Boolean(engagementProps?.(post.id)?.saved);
          return (
            <ImmersiveSlide
              key={`${post.id}-${index}`}
              post={post}
              active={post.id === activeId}
              localLiked={liked}
              localSaved={saved}
              onOpenComments={() => {
                if (!requireEngagementSignedIn(viewerSignedIn, loginNextFor(post.id))) return;
                setActiveId(post.id);
                setCommentsOpen(true);
              }}
              onOpenShare={() => {
                setActiveId(post.id);
                setShareOpen(true);
              }}
              onOpenFork={() => {
                if (!requireEngagementSignedIn(viewerSignedIn, loginNextFor(post.id))) return;
                setActiveId(post.id);
                setForkOpen(true);
              }}
              onOpenZip={() => {
                if (!requireEngagementSignedIn(viewerSignedIn, loginNextFor(post.id))) return;
                setActiveId(post.id);
                setZipOpen(true);
              }}
              onToggleLike={() => void toggleEngagement("like", post.id, !liked)}
              onToggleSave={() => void toggleEngagement("save", post.id, !saved)}
            />
          );
        })}
        {loading ? (
          <p className="ii1-immersive__hint">Finding similar moments…</p>
        ) : stack.length > 1 ? (
          <p className="ii1-immersive__hint">Scroll for similar moments</p>
        ) : null}
      </div>

      {shareHandle ? (
        <Ii1ShareMenu
          handle={shareHandle}
          postId={commentTargetId}
          caption={focusPost.caption}
          mediaUrl={focusPost.main.url || undefined}
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          canRepost={!focusPost.likedOf && !focusPost.id.startsWith("ii1-demo-")}
          reposted={repostedMap[focusPost.id] ?? Boolean(engagementProps?.(focusPost.id)?.reposted)}
          onRepost={(on) => void toggleRepost(focusPost.id, on)}
          viewerSignedIn={viewerSignedIn}
          loginNext={loginNextFor(focusPost.id)}
        />
      ) : null}

      {commentsEnabled ? (
        <Ii1CommentsSheet
          open={commentsOpen}
          onClose={() => setCommentsOpen(false)}
          momentId={commentTargetId}
          postAuthorHandle={shareHandle || undefined}
          projectId={focusPost.projectId}
          projectTitle={focusPost.projectTitle}
          viewerSignedIn={viewerSignedIn}
          loginNext={loginNextFor(focusPost.id)}
          initialCount={focusPost.comments ?? 0}
        />
      ) : null}

      {forkOpen && focusPost.projectId ? (
        <ForkVaultModal
          open
          parentProjectId={focusPost.projectId}
          parentTitle={focusPost.projectTitle || focusPost.caption || "Process"}
          defaultTitle={`Fork of ${(focusPost.projectTitle || focusPost.caption || "design").slice(0, 60)}`}
          onClose={() => setForkOpen(false)}
          onForked={(id, tip) => {
            setForkOpen(false);
            onClose();
            const q = new URLSearchParams({ forked: "1" });
            if (tip) q.set("tip", tip);
            router.push(`/projects/${id}?${q.toString()}#chronicle`);
          }}
        />
      ) : null}

      {zipOpen && focusPost.viewerForkProjectId ? (
        <ZipVaultModal
          open
          childProjectId={focusPost.viewerForkProjectId}
          childTitle={focusPost.projectTitle || focusPost.caption || "Fork"}
          parentTitle={focusPost.projectTitle || undefined}
          onClose={() => setZipOpen(false)}
        />
      ) : null}
    </div>
  );
}
