"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { onHardNavClick } from "@/lib/nav/hard-navigate";
import { mainProfileHref } from "@/lib/ii1/line-profile";
import { Ii1CommentsSheet } from "@/components/feed/Ii1CommentsSheet";
import { Ii1FeedVideo } from "@/components/feed/Ii1FeedVideo";
import { Ii1MediaCarousel } from "@/components/feed/Ii1MediaCarousel";
import { Ii1ProcessMatrix } from "@/components/feed/Ii1ProcessMatrix";
import { Ii1EngagementRail } from "@/components/feed/Ii1EngagementRail";
import { Ii1SendToDmSheet } from "@/components/feed/Ii1SendToDmSheet";
import { Ii1TriptychStage } from "@/components/feed/Ii1TriptychStage";
import { ForkVaultModal } from "@/components/projects/ForkVaultModal";
import { ZipVaultModal } from "@/components/projects/ZipVaultModal";
import { Ii1GuestAccountGate } from "@/components/feed/Ii1GuestAccountGate";
import { Ii1AnimatedMark } from "@/components/brand/Ii1AnimatedMark";
import { lockBodyScroll } from "@/lib/ui/body-scroll-lock";
import { momentsToIi1Posts } from "@/lib/morpho/moment-to-ii1";
import { filledTriptychPanes, triptychCellsAtStep, unitFrac } from "@/lib/morpho/triptych-layout";
import { focalForLook, ii1FocalStyle } from "@/lib/morpho/media-focal";
import {
  II1_ASPECT_RATIO,
  cellAt,
  clampProcessStamps,
  filledStepIndicesOnType,
  ii1PostFrameLocked,
  latestFilledStepOnType,
  nextFilledStepOnType,
  primaryProcessFace,
  processTypeCount,
  resolveProcessCursor,
  showProcessBoard,
  type Ii1Post,
} from "@/lib/morpho/post-formats";
import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";
import {
  canShowIi1Fork,
  goIi1ForkSignIn,
  ii1ForkDraftHref,
  requestIi1MediaFork,
} from "@/lib/ii1/fork-client";
import { ii1ZipRailEnabled, resolveIi1ZipUiState } from "@/lib/ii1/zip-ui-state";
import { requireIi1Account } from "@/lib/ii1/welcome-href";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";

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
  viewerHandle?: string | null;
  /**
   * When false (share /m/{id} open), keep the linked post only so the stage
   * cannot snap to a similar neighbor and feel like the wrong moment.
   */
  loadSimilar?: boolean;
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

/** + create locks Frame with cover; Chronicle/other hug with contain. */
function mediaFitForPost(post: Pick<Ii1Post, "frameLocked" | "projectId">): "cover" | "contain" {
  return ii1PostFrameLocked(post) ? "cover" : "contain";
}

type ImmersiveShareSnapshot = {
  mediaUrl?: string;
  mediaFocal?: ReturnType<typeof focalForLook>;
  slideUrls: string[];
  slideFrames: Array<{ url: string; focal: ReturnType<typeof focalForLook> }>;
  processThumbUrls: string[];
  processFrames: Array<{ url: string; focal: ReturnType<typeof focalForLook> }>;
  activeSlideIndex: number;
  activeProcessIndex: number;
  hasProcess: boolean;
  aspect: Ii1Post["aspect"];
  stampId?: string | null;
};

function ImmersiveSlide({
  post,
  active,
  onOpenComments,
  onSend,
  onOpenFork,
  onOpenZip,
  showFork,
  localLiked,
  localSaved,
  localReposted,
  onToggleLike,
  onToggleSave,
  onToggleRepost,
  viewerHandle,
}: {
  post: Ii1Post;
  active: boolean;
  onOpenComments: () => void;
  onSend: (snap: ImmersiveShareSnapshot) => void;
  onOpenFork: () => void;
  onOpenZip: () => void;
  showFork: boolean;
  localLiked: boolean;
  localSaved: boolean;
  localReposted: boolean;
  onToggleLike: () => void;
  onToggleSave: () => void;
  onToggleRepost: () => void;
  viewerHandle?: string | null;
}) {
  const stamps = useMemo(() => clampProcessStamps(post.process), [post.process]);
  const typeCount = processTypeCount(stamps);
  /* Process chrome only for real multi-step / multi-lane boards, not plain images. */
  const matrixVisible = showProcessBoard(stamps);
  const [stepIndex, setStepIndex] = useState(() => latestFilledStepOnType(stamps, 0));
  const [typeIndex, setTypeIndex] = useState(0);
  /** Off until Play; auto-start was wrapping latest→first and looked broken. */
  const [playing, setPlaying] = useState(false);
  const [swipeOrigin, setSwipeOrigin] = useState<{ x: number; y: number } | null>(null);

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
  const mediaUrl = (face?.url || post.main.url || "").trim();
  const mediaKind = face?.mediaKind || post.main.mediaKind || post.mediaKind;
  const frameLocked = ii1PostFrameLocked(post);
  const fit = mediaFitForPost(post);
  const handle = post.author?.handle;
  const zipUiState = resolveIi1ZipUiState({
    projectId: post.projectId,
    forkParentMomentId: post.forkParentMomentId,
    forkParentHandle: post.forkParentHandle,
    viewerForkProjectId: post.viewerForkProjectId,
    viewerZipStatus: post.viewerZipStatus,
  });
  const displayName = (post.author?.displayName || handle || "Member").trim();
  const frac = unitFrac(post.aspect);
  const stageStyle = (
    frameLocked
      ? {
          "--ii1-aspect": II1_ASPECT_RATIO[post.aspect],
          "--ii1-aw": String(frac.w),
          "--ii1-ah": String(frac.h),
        }
      : {}
  ) as CSSProperties;
  const triptychCells = triptychCellsAtStep(stamps, safeStep, typeCount);
  const showCollage = matrixVisible && filledTriptychPanes(triptychCells).length >= 2;
  const gallerySlides =
    !matrixVisible && post.slides && post.slides.length > 0
      ? post.slides
      : !matrixVisible && post.main?.url
        ? [post.main]
        : [];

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

  function onStagePointerDown(clientX: number, clientY: number) {
    setSwipeOrigin({ x: clientX, y: clientY });
  }

  function onStagePointerUp(clientX: number, clientY: number) {
    if (swipeOrigin == null) return;
    const dx = clientX - swipeOrigin.x;
    const dy = clientY - swipeOrigin.y;
    setSwipeOrigin(null);
    const ax = Math.abs(dx);
    const ay = Math.abs(dy);
    if (ax < 40 && ay < 40) return;
    if (ax >= ay * 1.15) {
      nudgeStep(dx < 0 ? 1 : -1);
      return;
    }
    if (ay >= ax * 1.15 && typeCount > 1) {
      nudgeType(dy < 0 ? -1 : 1);
    }
  }

  const stageMedia = showCollage ? (
    <div
      className={`ii1-immersive__stage ii1-immersive__stage--triptych${
        frameLocked ? " ii1-immersive__stage--frame-locked" : " ii1-immersive__stage--hug"
      }`}
    >
      <Ii1TriptychStage
        cells={triptychCells}
        aspect={post.aspect}
        collage={post.collage}
        keepEmpty={false}
        mediaFit={fit}
        activeLane={safeType}
        onSelectLane={selectType}
        stepIndex={safeStep}
      />
    </div>
  ) : gallerySlides.length > 1 ? (
    <div
      className={`ii1-immersive__stage${
        frameLocked ? "" : " ii1-immersive__stage--natural"
      }`}
    >
      <Ii1MediaCarousel slides={gallerySlides} alt={post.caption} />
    </div>
  ) : (
    <div
      className={`ii1-immersive__stage${
        frameLocked ? "" : " ii1-immersive__stage--natural"
      }`}
    >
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
          <Ii1AnimatedMark mode="still" className="ii1-immersive__placeholder-live" />
          <strong>{post.caption || "Moment"}</strong>
        </div>
      )}
    </div>
  );

  return (
    <section
      className={`ii1-immersive__slide ii1-immersive__slide--${post.aspect} ii1-immersive__slide--fit-${fit}${
        frameLocked ? " ii1-immersive__slide--frame-locked" : " ii1-immersive__slide--hug"
      }`}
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
          <div
            className={typeCount > 1 ? "ii1-immersive__swipe ii1-immersive__swipe--lanes" : "ii1-immersive__swipe"}
            onPointerDown={(e) => {
              if (e.pointerType === "mouse" && e.button !== 0) return;
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                /* ignore */
              }
              onStagePointerDown(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
                try {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                } catch {
                  /* ignore */
                }
              }
              onStagePointerUp(e.clientX, e.clientY);
            }}
            onPointerCancel={() => setSwipeOrigin(null)}
          >
            {stageMedia}
          </div>
        </Ii1ProcessMatrix>
      ) : (
        stageMedia
      )}

      <div className="ii1-immersive__chrome">
        <div className="ii1-immersive__meta">
          <Link
            href={`/explore?open=${encodeURIComponent(post.id)}`}
            className="ii1-immersive__mark"
            aria-label="II.I feed"
          >
            <Ii1AnimatedMark mode="compact" />
          </Link>
          {handle ? (
            post.id.startsWith("ii1-demo-") ? (
              <span className="ii1-immersive__author">
                <strong>{displayName}</strong>
                <span>@{handle}</span>
              </span>
            ) : (
              <Link
                href={mainProfileHref(handle)}
                className="ii1-immersive__author"
                prefetch
              >
                <strong>{displayName}</strong>
                <span>@{handle}</span>
              </Link>
            )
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
          reposted={localReposted}
          likeCount={post.likes ?? 0}
          commentCount={post.comments ?? 0}
          saveCount={post.saves ?? 0}
          repostCount={post.reposts ?? 0}
          forkCount={post.forks ?? 0}
          hideCounts={
            Boolean(viewerHandle) &&
            Boolean(handle) &&
            viewerHandle!.toLowerCase() === handle!.toLowerCase()
          }
          canRepost={!Boolean(post.likedOf) && !post.id.startsWith("ii1-demo-")}
          canFork={showFork}
          canJoin={ii1ZipRailEnabled(zipUiState)}
          zipPending={zipUiState === "pending"}
          leading={
            handle ? (
              post.id.startsWith("ii1-demo-") ? (
                <span className="ii1-immersive__avatar" aria-label={`@${handle} profile`}>
                  {sanitizeAvatarUrl(post.author?.avatarUrl) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={sanitizeAvatarUrl(post.author?.avatarUrl) as string} alt="" />
                  ) : (
                    <span>{handle.slice(0, 1).toUpperCase()}</span>
                  )}
                </span>
              ) : (
                <Link
                  href={mainProfileHref(handle)}
                  className="ii1-immersive__avatar"
                  aria-label={`@${handle} profile`}
                  prefetch
                >
                  {sanitizeAvatarUrl(post.author?.avatarUrl) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={sanitizeAvatarUrl(post.author?.avatarUrl) as string} alt="" />
                  ) : (
                    <span>{handle.slice(0, 1).toUpperCase()}</span>
                  )}
                </Link>
              )
            ) : null
          }
          onLove={onToggleLike}
          onComment={onOpenComments}
          onRepost={onToggleRepost}
          onSend={() => {
            const processFrames = filledOnType
              .map((step) => {
                const media = cellAt(stamps, step, safeType);
                if (!media?.url) return null;
                return { url: media.url, focal: focalForLook(media, "single") };
              })
              .filter((f): f is NonNullable<typeof f> => Boolean(f));
            onSend({
              mediaUrl: mediaUrl || undefined,
              mediaFocal: focalForLook(face ?? post.main, "single"),
              aspect: post.aspect,
              slideUrls: (post.slides ?? []).map((s) => s.url).filter(Boolean),
              slideFrames: (post.slides ?? [])
                .filter((s) => Boolean(s.url))
                .map((s) => ({ url: s.url, focal: focalForLook(s, "single") })),
              processThumbUrls: processFrames.map((f) => f.url).slice(0, 6),
              processFrames,
              activeSlideIndex: 0,
              activeProcessIndex: Math.max(0, filledOnType.indexOf(safeStep)),
              hasProcess: stamps.length > 0,
              stampId: (() => {
                const id = stamps[safeStep]?.id;
                return id && !id.startsWith("ii1-") ? id : null;
              })(),
            });
          }}
          onSave={onToggleSave}
          onFork={onOpenFork}
          onJoin={onOpenZip}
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
  viewerHandle = null,
  loadSimilar = true,
}: Props) {
  const router = useRouter();
  const [similar, setSimilar] = useState<Ii1Post[]>([]);
  const [loading, setLoading] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [shareSnap, setShareSnap] = useState<ImmersiveShareSnapshot | null>(null);
  const [forkOpen, setForkOpen] = useState(false);
  const [zipOpen, setZipOpen] = useState(false);
  const [forkBusy, setForkBusy] = useState(false);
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

    if (!loadSimilar) {
      setSimilar([]);
      setLoading(false);
      return;
    }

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
  }, [open, seedPost?.id, initialCommentsOpen, loadSimilar]);

  const stack = useMemo(() => {
    if (!seedPost) return [];
    const rest = similar.filter((p) => p.id !== seedPost.id);
    return [seedPost, ...rest];
  }, [seedPost, similar]);

  useEffect(() => {
    if (!open) return;
    const unlock = lockBodyScroll();
    document.documentElement.classList.add("ii1-immersive-open");
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      unlock();
      document.documentElement.classList.remove("ii1-immersive-open");
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  async function toggleEngagement(kind: "like" | "save", postId: string, next: boolean) {
    const guestNext = `/m/${postId}`;
    if (!requireIi1Account(viewerSignedIn, guestNext)) return;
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
      /* ignore */
    }
  }

  async function toggleRepost(postId: string, next: boolean) {
    const guestNext = `/m/${postId}`;
    if (!requireIi1Account(viewerSignedIn, guestNext)) return;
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
      /* ignore */
    }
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
          <Link
            href={seedPost ? `/explore?open=${encodeURIComponent(seedPost.id)}` : "/explore"}
            className="ii1-immersive__title"
            aria-label="II.I feed"
          >
            <Ii1AnimatedMark mode="compact" />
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
          const reposted = repostedMap[post.id] ?? Boolean(engagementProps?.(post.id)?.reposted);
          return (
            <ImmersiveSlide
              key={`${post.id}-${index}`}
              post={post}
              active={post.id === activeId}
              localLiked={liked}
              localSaved={saved}
              localReposted={reposted}
              onOpenComments={() => {
                setActiveId(post.id);
                setCommentsOpen(true);
              }}
              onSend={(snap) => {
                setActiveId(post.id);
                setShareSnap(snap);
                setSendOpen(true);
              }}
              onOpenFork={() => {
                const isDemo = post.id.startsWith("ii1-demo-");
                const isOwn =
                  Boolean(viewerHandle) &&
                  Boolean(post.author?.handle) &&
                  viewerHandle!.toLowerCase() === post.author!.handle.toLowerCase();
                if (!canShowIi1Fork({ isDemo, isOwn })) return;
                if (!viewerSignedIn) {
                  goIi1ForkSignIn(`/m/${post.id}`);
                  return;
                }
                setActiveId(post.id);
                if (post.projectId) {
                  setForkOpen(true);
                  return;
                }
                if (forkBusy) return;
                setForkBusy(true);
                void requestIi1MediaFork(post.id)
                  .then(({ id }) => {
                    onClose();
                    router.push(ii1ForkDraftHref(id));
                  })
                  .finally(() => setForkBusy(false));
              }}
              onOpenZip={() => {
                if (!post.viewerForkProjectId) return;
                if (!viewerSignedIn) {
                  goIi1ForkSignIn(`/m/${post.id}`);
                  return;
                }
                setActiveId(post.id);
                setZipOpen(true);
              }}
              showFork={canShowIi1Fork({
                isDemo: post.id.startsWith("ii1-demo-"),
                isOwn:
                  Boolean(viewerHandle) &&
                  Boolean(post.author?.handle) &&
                  viewerHandle!.toLowerCase() === post.author!.handle.toLowerCase(),
              })}
              onToggleLike={() => void toggleEngagement("like", post.id, !liked)}
              onToggleSave={() => void toggleEngagement("save", post.id, !saved)}
              onToggleRepost={() => void toggleRepost(post.id, !reposted)}
              viewerHandle={viewerHandle}
            />
          );
        })}
        {loading ? (
          <p className="ii1-immersive__hint">Finding similar moments…</p>
        ) : stack.length > 1 ? (
          <p className="ii1-immersive__hint">Scroll for similar moments</p>
        ) : null}
      </div>

      <Ii1SendToDmSheet
        open={sendOpen}
        onClose={() => {
          setSendOpen(false);
          setShareSnap(null);
        }}
        postId={commentTargetId}
        authorHandle={shareHandle || "ii1"}
        caption={focusPost.caption}
        viewerSignedIn={viewerSignedIn}
        mediaUrl={shareSnap?.mediaUrl || focusPost.main.url || undefined}
        mediaFocal={shareSnap?.mediaFocal}
        aspect={shareSnap?.aspect ?? focusPost.aspect}
        projectId={focusPost.projectId}
        projectTitle={focusPost.projectTitle}
        slideUrls={shareSnap?.slideUrls ?? focusPost.slides?.map((s) => s.url).filter(Boolean)}
        slideFrames={shareSnap?.slideFrames}
        processThumbUrls={
          shareSnap?.processThumbUrls ??
          focusPost.process
            ?.flatMap((stamp) => stamp.options?.map((o) => o.url) ?? [stamp.face?.url])
            .filter((url): url is string => Boolean(url))
            .slice(0, 6)
        }
        processFrames={
          shareSnap?.processFrames ??
          (focusPost.process ?? []).flatMap((stamp) => {
            const opts = stamp.options?.length ? stamp.options : stamp.face ? [stamp.face] : [];
            return opts
              .filter((o) => Boolean(o.url))
              .map((o) => ({ url: o.url, focal: focalForLook(o, "single") }));
          })
        }
        activeSlideIndex={shareSnap?.activeSlideIndex ?? 0}
        activeProcessIndex={shareSnap?.activeProcessIndex ?? 0}
        hasProcess={shareSnap?.hasProcess ?? Boolean(focusPost.process?.length)}
        stampId={shareSnap?.stampId ?? null}
      />

      {commentsEnabled ? (
        <Ii1CommentsSheet
          open={commentsOpen}
          onClose={() => setCommentsOpen(false)}
          momentId={commentTargetId}
          postAuthorHandle={shareHandle || undefined}
          projectId={focusPost.projectId}
          projectTitle={focusPost.projectTitle}
          viewerSignedIn={viewerSignedIn}
          loginNext={`/m/${commentTargetId}`}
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
          parentTitle={focusPost.projectTitle || focusPost.caption || "Parent"}
          onClose={() => setZipOpen(false)}
          onProposed={() => {
            setZipOpen(false);
          }}
        />
      ) : null}

      {!viewerSignedIn && seedPost ? (
        <Ii1GuestAccountGate
          signedIn={false}
          nextPath={`/m/${seedPost.id}`}
        />
      ) : null}
    </div>
  );
}
