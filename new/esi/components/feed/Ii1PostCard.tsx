"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { FollowHandleButton } from "@/components/feed/FollowHandleButton";
import { Ii1CameraCapture, type Ii1CameraMode } from "@/components/feed/Ii1CameraCapture";
import { Ii1CommentsSheet } from "@/components/feed/Ii1CommentsSheet";
import { Ii1MediaCarousel } from "@/components/feed/Ii1MediaCarousel";
import { Ii1PdfBookFlip } from "@/components/feed/Ii1PdfBookFlip";
import { Ii1ShareMenu } from "@/components/feed/Ii1ShareMenu";
import { ForkVaultModal } from "@/components/projects/ForkVaultModal";
import { compressMomentMediaFile } from "@/lib/media/camera-still";
import { MAX_MOMENT_MEDIA_BYTES } from "@/lib/media/form-file-data-url";
import { processStampsToIi1 } from "@/lib/morpho/moment-to-ii1";
import {
  II1_ASPECT_RATIO,
  II1_BRAND,
  II1_MAIN_MAX_WIDTH,
  II1_PROCESS_MAX_STEPS,
  II1_PROCESS_MAX_TYPES,
  cellAt,
  clampProcessStamps,
  filledStepIndicesOnType,
  highestFilledTypeIndex,
  nextFilledStepOnType,
  processTypeCount,
  processTypeLabel,
  resolveProcessCursor,
  showProcessBoard,
  type Ii1Post,
} from "@/lib/morpho/post-formats";
import type { ProcessStampRecord } from "@/types/profile";

type ProcessAppendAxis = "x" | "y";

export type Ii1ProcessContinuedPayload = {
  momentId: string;
  processStamps: ProcessStampRecord[];
};

type Props = {
  post: Ii1Post;
  feedContext?: "explore" | "profile";
  profileHandle?: string;
  showAuthor?: boolean;
  /** Signed-in viewer handle (hide Follow on own posts). */
  viewerHandle?: string | null;
  /** When false, Follow still shows and routes to login. */
  viewerSignedIn?: boolean;
  onDelete?: (id: string) => void;
  liked?: boolean;
  saved?: boolean;
  reposted?: boolean;
  onLike?: (on: boolean) => void;
  onSave?: (on: boolean) => void;
  onRepost?: (on: boolean) => void;
  /** Open the comments sheet on mount (Activity deep links). */
  initialCommentsOpen?: boolean;
  /** Called after a process step is appended (move post to feed top). */
  onProcessContinued?: (payload: Ii1ProcessContinuedPayload) => void;
};

function relativeWhen(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 14) return `${days}d`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function padIndex(i: number): string {
  return String(i + 1).padStart(2, "0");
}

function HeartIcon({ filled = false }: { filled?: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 20s-7-4.4-7-9.2A3.8 3.8 0 0 1 12 7.5a3.8 3.8 0 0 1 7 3.3C19 15.6 12 20 12 20Z"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinejoin="round"
        fill={filled ? "currentColor" : "none"}
      />
    </svg>
  );
}

function CommentIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M5 6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v7A2.5 2.5 0 0 1 16.5 16H10l-4 3.2V16H7.5A2.5 2.5 0 0 1 5 13.5v-7Z"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7Z"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

function RepostIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M17 1v4H7a4 4 0 0 0-4 4v2M7 23v-4h10a4 4 0 0 0 4-4v-2"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="m17 1 3 3-3 3M7 23l-3-3 3-3"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SaveIcon({ filled = false }: { filled?: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M7 4h10a1 1 0 0 1 1 1v15l-6-3.2L6 20V5a1 1 0 0 1 1-1Z"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinejoin="round"
        fill={filled ? "currentColor" : "none"}
      />
    </svg>
  );
}

/** Git-fork style (Cursor / GitHub), matches other 24px action strokes. */
function ForkIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="6" cy="6" r="2.25" stroke="currentColor" strokeWidth="1.55" />
      <circle cx="18" cy="6" r="2.25" stroke="currentColor" strokeWidth="1.55" />
      <circle cx="6" cy="18" r="2.25" stroke="currentColor" strokeWidth="1.55" />
      <path
        d="M6 8.25v7.5M18 8.25v1.5A5.25 5.25 0 0 1 12.75 15H6"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Zipper / rejoin: two rails closing into one pull. */
function ZipIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M8 4v7.5L12 15l4-3.5V4"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M8 7.5h3.5M12.5 7.5H16M8.75 10.5H11.5M12.5 10.5h2.75"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
      />
      <path
        d="M12 15v5"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
      />
      <circle cx="12" cy="20.25" r="1.35" stroke="currentColor" strokeWidth="1.55" />
    </svg>
  );
}

function Chevron({ dir }: { dir: "left" | "right" | "up" | "down" }) {
  const d =
    dir === "left"
      ? "M15 6 9 12l6 6"
      : dir === "right"
        ? "M9 6l6 6-6 6"
        : dir === "up"
          ? "M6 15l6-6 6 6"
          : "M6 9l6 6 6-6";
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d={d}
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Ii1PostCard({
  post,
  feedContext = "explore",
  profileHandle,
  showAuthor,
  viewerHandle = null,
  viewerSignedIn = false,
  onDelete,
  liked: likedProp,
  saved: savedProp,
  reposted: repostedProp,
  onLike,
  onSave,
  onRepost,
  initialCommentsOpen = false,
  onProcessContinued,
}: Props) {
  const stamps = useMemo(() => clampProcessStamps(post.process), [post.process]);
  const typeCount = processTypeCount(stamps);
  const [stepIndex, setStepIndex] = useState(() => Math.max(0, stamps.length - 1));
  const [typeIndex, setTypeIndex] = useState(0);
  const [liked, setLiked] = useState(Boolean(likedProp));
  const [saved, setSaved] = useState(Boolean(savedProp));
  const [reposted, setReposted] = useState(Boolean(repostedProp));
  const [likeCount, setLikeCount] = useState(post.likes ?? 0);
  const [saveCount, setSaveCount] = useState(post.saves ?? 0);
  const [repostCount, setRepostCount] = useState(post.reposts ?? 0);
  const [commentCount, setCommentCount] = useState(post.comments ?? 0);
  const [forkCount] = useState(post.forks ?? 0);
  const [shareOpen, setShareOpen] = useState(false);
  const [forkOpen, setForkOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(Boolean(initialCommentsOpen));
  /** Autoplay along S on the current type track; scrub pauses. */
  const [playing, setPlaying] = useState(() => filledStepIndicesOnType(stamps, 0).length > 1);
  const [swipeX, setSwipeX] = useState<number | null>(null);
  const [continuingProcess, setContinuingProcess] = useState(false);
  const [processError, setProcessError] = useState<string | null>(null);
  const [processCameraOpen, setProcessCameraOpen] = useState(false);
  const [processCameraMode, setProcessCameraMode] = useState<Ii1CameraMode>("photo");
  /** Which matrix axis the next file/camera capture appends to. */
  const processAppendAxisRef = useRef<ProcessAppendAxis>("x");
  const [appendAxis, setAppendAxis] = useState<ProcessAppendAxis>("x");
  /** After append, jump cursor once the parent refreshes stamps. */
  const pendingCursorRef = useRef<{ step: number; type: number } | null>(null);
  const [collabHandle, setCollabHandle] = useState("");
  const [collabBusy, setCollabBusy] = useState(false);
  const [collabMsg, setCollabMsg] = useState<string | null>(null);
  const processFileRef = useRef<HTMLInputElement>(null);
  const articleRef = useRef<HTMLElement | null>(null);
  const impressedRef = useRef(false);

  useEffect(() => {
    pendingCursorRef.current = null;
    setStepIndex(Math.max(0, stamps.length - 1));
    setTypeIndex(0);
    setPlaying(filledStepIndicesOnType(stamps, 0).length > 1);
    // Only reset when switching posts; appends use pendingCursorRef.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional post-id reset
  }, [post.id]);

  useEffect(() => {
    const pending = pendingCursorRef.current;
    if (!pending || stamps.length === 0) return;
    pendingCursorRef.current = null;
    const resolved = resolveProcessCursor(stamps, pending.step, pending.type);
    if (!resolved) return;
    setStepIndex(resolved.step);
    setTypeIndex(resolved.type);
    setPlaying(false);
  }, [stamps, typeCount]);

  useEffect(() => {
    if (likedProp != null) setLiked(likedProp);
  }, [likedProp]);

  useEffect(() => {
    if (savedProp != null) setSaved(savedProp);
  }, [savedProp]);

  useEffect(() => {
    if (repostedProp != null) setReposted(repostedProp);
  }, [repostedProp]);

  useEffect(() => {
    setLikeCount(post.likes ?? 0);
  }, [post.likes]);

  useEffect(() => {
    setSaveCount(post.saves ?? 0);
  }, [post.saves]);

  useEffect(() => {
    setRepostCount(post.reposts ?? 0);
  }, [post.reposts]);

  useEffect(() => {
    setCommentCount(post.comments ?? 0);
  }, [post.comments]);

  const cursor = resolveProcessCursor(stamps, stepIndex, typeIndex);
  const safeStep = cursor?.step ?? 0;
  const safeType = cursor?.type ?? 0;
  const displayMain = cursor?.media ?? post.main;
  const activeStamp = stamps[safeStep];
  const filledOnType = filledStepIndicesOnType(stamps, safeType);

  useEffect(() => {
    if (!playing || filledOnType.length < 2) return;
    const id = window.setInterval(() => {
      setStepIndex((prev) => {
        const next = nextFilledStepOnType(stamps, safeType, prev, 1, true);
        return next ?? prev;
      });
    }, 900);
    return () => window.clearInterval(id);
  }, [playing, filledOnType.length, safeType, stamps]);

  const author = post.author;
  const handle = author?.handle ?? profileHandle;
  const displayName = (author?.displayName || handle || "").trim() || handle || "Member";
  const shouldShowAuthor = showAuthor ?? feedContext === "explore";
  const isOwnAuthor =
    Boolean(viewerHandle) &&
    Boolean(handle) &&
    viewerHandle!.toLowerCase() === handle!.toLowerCase();
  const isDemo = post.id.startsWith("ii1-demo-");
  const canAddProcess = (isOwnAuthor || Boolean(post.canAddProcess)) && !isDemo;
  const showAuthorFollow = shouldShowAuthor && Boolean(handle) && !isOwnAuthor;
  const hasProcess = stamps.length > 0;
  const boardVisible = showProcessBoard(stamps);
  const hasTypes = typeCount > 1;
  const commentTargetId = post.repostOf?.targetId ?? post.likedOf?.targetId ?? post.id;
  const commentsEnabled = !commentTargetId.startsWith("ii1-demo-");

  useEffect(() => {
    if (isDemo || !viewerSignedIn || impressedRef.current) return;
    const el = articleRef.current;
    if (!el) return;
    const started = { t: 0 };
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.55) {
          if (!started.t) started.t = Date.now();
        } else if (started.t && !impressedRef.current) {
          const dwellMs = Date.now() - started.t;
          impressedRef.current = true;
          void fetch("/api/explore/impressions", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ momentId: commentTargetId, dwellMs }),
          }).catch(() => undefined);
        }
      },
      { threshold: [0.55] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [commentTargetId, isDemo, viewerSignedIn]);

  function selectStep(index: number) {
    if (stamps.length === 0) return;
    setPlaying(false);
    const resolved = resolveProcessCursor(stamps, index, safeType);
    if (!resolved) return;
    setStepIndex(resolved.step);
    setTypeIndex(resolved.type);
  }

  function selectType(index: number) {
    if (typeCount === 0) return;
    setPlaying(false);
    const resolved = resolveProcessCursor(stamps, safeStep, index);
    if (!resolved) return;
    setStepIndex(resolved.step);
    setTypeIndex(resolved.type);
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
    const next = Math.max(0, Math.min(typeCount - 1, safeType + direction));
    if (next === safeType) return;
    selectType(next);
  }

  function onStagePointerDown(clientX: number) {
    if (!boardVisible) return;
    setSwipeX(clientX);
  }

  function onStagePointerUp(clientX: number) {
    if (swipeX == null || !boardVisible) {
      setSwipeX(null);
      return;
    }
    const dx = clientX - swipeX;
    setSwipeX(null);
    if (Math.abs(dx) < 48) return;
    nudgeStep(dx < 0 ? 1 : -1);
  }

  function openComments() {
    if (!commentsEnabled) return;
    setCommentsOpen(true);
  }

  function beginProcessPick(axis: ProcessAppendAxis) {
    if (continuingProcess) return;
    if (axis === "x" && stamps.length >= II1_PROCESS_MAX_STEPS) {
      setProcessError(`This process already has ${II1_PROCESS_MAX_STEPS} steps.`);
      return;
    }
    if (axis === "y" && typeCount >= II1_PROCESS_MAX_TYPES) {
      setProcessError(`This process already has ${II1_PROCESS_MAX_TYPES} types.`);
      return;
    }
    setProcessError(null);
    setAppendAxis(axis);
    processAppendAxisRef.current = axis;
    processFileRef.current?.click();
  }

  function beginProcessCamera(axis: ProcessAppendAxis, mode: Ii1CameraMode) {
    if (continuingProcess) return;
    if (axis === "x" && stamps.length >= II1_PROCESS_MAX_STEPS) {
      setProcessError(`This process already has ${II1_PROCESS_MAX_STEPS} steps.`);
      return;
    }
    if (axis === "y" && typeCount >= II1_PROCESS_MAX_TYPES) {
      setProcessError(`This process already has ${II1_PROCESS_MAX_TYPES} types.`);
      return;
    }
    setProcessError(null);
    setAppendAxis(axis);
    processAppendAxisRef.current = axis;
    setProcessCameraMode(mode);
    setProcessCameraOpen(true);
  }

  async function onProcessFilePicked(picked: File | null) {
    if (!picked || isDemo) return;
    const axis = processAppendAxisRef.current;
    setProcessError(null);
    setContinuingProcess(true);
    try {
      let file = picked;
      if (file.type.startsWith("image/")) {
        file = await compressMomentMediaFile(file);
      }
      if (file.size > MAX_MOMENT_MEDIA_BYTES) {
        setProcessError(
          `Media must be under ${Math.round(MAX_MOMENT_MEDIA_BYTES / (1024 * 1024))} MB. Try a smaller photo or shorter clip.`,
        );
        return;
      }
      const form = new FormData();
      form.set("axis", axis);
      form.set("process_file_0", file);

      if (axis === "y") {
        form.set(
          "typeLabel",
          `T${Math.min(II1_PROCESS_MAX_TYPES, Math.max(2, typeCount + 1))}`,
        );
        const stampId = activeStamp?.id;
        if (stampId && !stampId.startsWith("ii1-")) {
          form.set("stampId", stampId);
        }
      } else {
        // "START" is reserved for the cover stamp the server seeds automatically
        // the first time a post with zero stamps gets continued.
        const label = stamps.length === 0 ? "UPDATE" : `STEP ${stamps.length + 1}`;
        form.set("process", JSON.stringify([{ label }]));
        form.set("typeIndex", String(safeType));
      }

      const res = await fetch(`/api/moments/${commentTargetId}/process`, {
        method: "POST",
        credentials: "include",
        body: form,
      });
      const data = (await res.json().catch(() => ({}))) as {
        processStamps?: ProcessStampRecord[];
        error?: string | { message?: string };
        message?: string;
      };
      if (!res.ok) {
        const errMsg =
          typeof data.error === "string"
            ? data.error
            : data.error?.message || data.message || "Could not add to process. Try again.";
        setProcessError(errMsg);
        return;
      }
      const nextStamps = Array.isArray(data.processStamps) ? data.processStamps : [];
      const mapped = processStampsToIi1(commentTargetId, nextStamps, {
        url: post.main.url,
        mediaKind: post.mediaKind === "video" ? "video" : "image",
        label: post.main.label ?? "COMPLETE",
      });
      if (axis === "y") {
        pendingCursorRef.current = {
          step: safeStep,
          type: Math.max(0, highestFilledTypeIndex(mapped)),
        };
      } else {
        pendingCursorRef.current = {
          step: Math.max(0, mapped.length - 1),
          type: safeType,
        };
      }
      onProcessContinued?.({ momentId: commentTargetId, processStamps: nextStamps });
    } catch (err) {
      setProcessError(err instanceof Error ? err.message : "Could not add to process. Try again.");
    } finally {
      setContinuingProcess(false);
      if (processFileRef.current) processFileRef.current.value = "";
    }
  }

  async function inviteCollab() {
    const handleValue = collabHandle.trim().replace(/^@/, "");
    if (!handleValue || !isOwnAuthor) return;
    setCollabBusy(true);
    setCollabMsg(null);
    try {
      const res = await fetch("/api/moments/collab-invites", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          momentId: commentTargetId,
          inviteeHandle: handleValue,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || "Invite failed");
      setCollabMsg(`Invite sent to @${handleValue}`);
      setCollabHandle("");
    } catch (e) {
      setCollabMsg(e instanceof Error ? e.message : "Invite failed");
    } finally {
      setCollabBusy(false);
    }
  }

  const stageStyle = {
    "--ii1-aspect": II1_ASPECT_RATIO[post.aspect],
    "--ii1-main-max": II1_MAIN_MAX_WIDTH[post.aspect],
  } as CSSProperties;

  const gallerySlides =
    !boardVisible && post.slides && post.slides.length > 0
      ? post.slides
      : displayMain.url
        ? [displayMain]
        : [];

  let media: ReactNode;
  if (post.mediaKind === "pdf" && post.pdfPages && post.pdfPages.length > 0) {
    media = (
      <Ii1PdfBookFlip
        pages={post.pdfPages}
        title={post.pdfTitle ?? "Portfolio"}
        className="ii1-post__book"
      />
    );
  } else if (gallerySlides.length > 0) {
    media = <Ii1MediaCarousel slides={gallerySlides} alt={post.caption} />;
  } else {
    media = (
      <div className="ii1-post__placeholder">
        <span className="ii1-post__placeholder-mark">{II1_BRAND.mark}</span>
        <strong>{post.caption || "Process"}</strong>
      </div>
    );
  }

  return (
    <article
      ref={articleRef}
      className={`ii1-post ii1-post--${post.aspect} ii1-post--${feedContext}${
        post.viewerRelation && post.viewerRelation !== "none" && post.viewerRelation !== "following"
          ? ` ii1-post--rel-${post.viewerRelation}`
          : ""
      }`}
      role="listitem"
      data-step={activeStamp?.id ?? "main"}
      data-type={safeType}
      data-relation={post.viewerRelation ?? "none"}
      data-lens={post.feedLens ?? undefined}
    >
      <header className="ii1-post__head">
        {shouldShowAuthor && handle ? (
          <div className="ii1-post__author-row">
            <Link href={`/u/${handle}`} className="ii1-post__user">
              <span className="ii1-post__avatar" aria-hidden>
                {author?.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={author.avatarUrl} alt="" />
                ) : (
                  initials(author?.displayName ?? handle)
                )}
              </span>
              <span className="ii1-post__user-meta">
                <span className="ii1-post__origin" title={II1_BRAND.name}>
                  {II1_BRAND.mark}
                </span>
                <span className="ii1-post__handle">{displayName}</span>
                {post.feedLens ? (
                  <>
                    <span className="ii1-post__dot" aria-hidden>
                      ·
                    </span>
                    <span className="ii1-post__lens">
                      {post.feedLens === "counterview"
                        ? "Counterview"
                        : post.feedLens === "devoted"
                          ? "Devoted"
                          : "Circle"}
                    </span>
                  </>
                ) : null}
                <span className="ii1-post__dot" aria-hidden>
                  ·
                </span>
                <time className="ii1-post__when" dateTime={post.createdAt}>
                  {relativeWhen(post.createdAt)}
                </time>
              </span>
            </Link>
            {showAuthorFollow ? (
              <FollowHandleButton
                handle={handle}
                initialFollowing={Boolean(post.viewerFollowing) || post.viewerRelation === "following"}
                variant="inline"
                signedIn={viewerSignedIn}
                loginNext={`/u/${encodeURIComponent(handle)}`}
              />
            ) : null}
          </div>
        ) : (
          <div className="ii1-post__user ii1-post__user--static">
            <span className="ii1-post__mark">{II1_BRAND.mark}</span>
            <time className="ii1-post__when" dateTime={post.createdAt}>
              {relativeWhen(post.createdAt)}
            </time>
          </div>
        )}
        <button type="button" className="ii1-post__more" aria-label="More">
          ···
        </button>
      </header>

      <div
        className={`ii1-post__stage${post.mediaKind === "pdf" ? " ii1-post__stage--book" : ""}`}
        style={stageStyle}
        onPointerDown={(e) => {
          if (e.pointerType === "mouse" && e.button !== 0) return;
          onStagePointerDown(e.clientX);
        }}
        onPointerUp={(e) => onStagePointerUp(e.clientX)}
        onPointerCancel={() => setSwipeX(null)}
      >
        <div className={`ii1-post__main${post.mediaKind === "pdf" ? " ii1-post__main--book" : ""}`}>
          {media}
        </div>
      </div>

      <div className="ii1-post__actions">
        <div className="ii1-post__actions-left">
          <span className="ii1-post__action-wrap">
            <button
              type="button"
              className={`ii1-post__action${liked ? " is-on" : ""}`}
              aria-pressed={liked}
              aria-label="Love"
              title="Love"
              onClick={() => {
                const next = !liked;
                setLiked(next);
                setLikeCount((c) => Math.max(0, c + (next ? 1 : -1)));
                onLike?.(next);
              }}
            >
              <HeartIcon filled={liked} />
            </button>
            {likeCount > 0 ? <span className="ii1-post__count">{likeCount}</span> : null}
          </span>
          <span className="ii1-post__action-wrap">
            <button
              type="button"
              className="ii1-post__action"
              aria-label="Comment"
              title="Comment"
              disabled={!commentsEnabled}
              onClick={openComments}
            >
              <CommentIcon />
            </button>
            {commentCount > 0 ? <span className="ii1-post__count">{commentCount}</span> : null}
          </span>
          <span className="ii1-post__action-wrap">
            <button
              type="button"
              className={`ii1-post__action${reposted ? " is-on" : ""}`}
              aria-pressed={reposted}
              aria-label={reposted ? "Undo repost" : "Repost"}
              title={reposted ? "Undo repost" : "Repost"}
              disabled={Boolean(post.likedOf) || post.id.startsWith("ii1-demo-")}
              onClick={() => {
                if (post.likedOf || post.id.startsWith("ii1-demo-")) return;
                const next = !reposted;
                setReposted(next);
                setRepostCount((c) => Math.max(0, c + (next ? 1 : -1)));
                onRepost?.(next);
              }}
            >
              <RepostIcon />
            </button>
            {repostCount > 0 ? <span className="ii1-post__count">{repostCount}</span> : null}
          </span>
          <button
            type="button"
            className="ii1-post__action"
            aria-label="Share"
            title="Share"
            onClick={() => setShareOpen(true)}
          >
            <ShareIcon />
          </button>
          {post.projectId && !post.id.startsWith("ii1-demo-") ? (
            <span className="ii1-post__action-wrap">
              <button
                type="button"
                className="ii1-post__action"
                aria-label="Fork vault"
                title="Fork"
                onClick={() => setForkOpen(true)}
              >
                <ForkIcon />
              </button>
              {forkCount > 0 ? <span className="ii1-post__count">{forkCount}</span> : null}
            </span>
          ) : null}
          <button
            type="button"
            className="ii1-post__action"
            aria-label="Zip (rejoin later)"
            title="Zip rejoins to the parent later"
            disabled
            style={{ opacity: 0.45 }}
          >
            <ZipIcon />
          </button>
        </div>
        <span className="ii1-post__action-wrap">
          <button
            type="button"
            className={`ii1-post__action${saved ? " is-on" : ""}`}
            aria-pressed={saved}
            aria-label="Save"
            onClick={() => {
              const next = !saved;
              setSaved(next);
              setSaveCount((c) => Math.max(0, c + (next ? 1 : -1)));
              onSave?.(next);
            }}
          >
            <SaveIcon filled={saved} />
          </button>
          {saveCount > 0 ? <span className="ii1-post__count">{saveCount}</span> : null}
        </span>
      </div>

      {post.repostOf ? (
        <p className="ii1-post__repost-label">
          Reposted
          {post.repostOf.originalHandle ? (
            <>
              {" "}
              from{" "}
              <Link href={`/u/${post.repostOf.originalHandle}`}>
                @{post.repostOf.originalHandle}
              </Link>
            </>
          ) : null}
        </p>
      ) : null}

      {post.likedOf ? (
        <p className="ii1-post__repost-label ii1-post__liked-label">
          Loved
          {post.likedOf.originalHandle ? (
            <>
              {" "}
              from{" "}
              <Link href={`/u/${post.likedOf.originalHandle}`}>
                @{post.likedOf.originalHandle}
              </Link>
            </>
          ) : null}
        </p>
      ) : null}

      {post.processContinued ? (
        <p className="ii1-post__repost-label ii1-post__continued-label">Continued the process</p>
      ) : null}

      {post.caption ? (
        <p className="ii1-post__caption">
          {handle ? <strong>{displayName}</strong> : null} {post.caption}
        </p>
      ) : null}

      {handle ? (
        <Ii1ShareMenu
          handle={handle}
          postId={post.repostOf?.targetId ?? post.id}
          caption={post.caption}
          mediaUrl={post.main.url || undefined}
          open={shareOpen}
          onClose={() => setShareOpen(false)}
        />
      ) : null}

      {commentsEnabled ? (
        <Ii1CommentsSheet
          open={commentsOpen}
          onClose={() => setCommentsOpen(false)}
          momentId={commentTargetId}
          postAuthorHandle={handle}
          projectId={post.projectId}
          projectTitle={post.projectTitle}
          viewerSignedIn={viewerSignedIn}
          loginNext={handle ? `/u/${handle}` : "/explore"}
          initialCount={commentCount}
          onCountChange={setCommentCount}
        />
      ) : null}

      {boardVisible || (canAddProcess && hasProcess) ? (
        <section className="ii1-process" aria-label="II.I process matrix">
          <header className="ii1-process__head">
            <p className="ii1-process__title">Process</p>
            <div className="ii1-process__head-actions">
              {filledOnType.length > 1 ? (
                <button
                  type="button"
                  className="ii1-process__play"
                  aria-pressed={playing}
                  aria-label={playing ? "Pause process" : "Play process"}
                  title={playing ? "Pause" : "Play"}
                  onClick={() => setPlaying((p) => !p)}
                >
                  {playing ? "Pause" : "Play"}
                </button>
              ) : null}
              <p className="ii1-process__hint">
                {filledOnType.length > 1
                  ? playing
                    ? `Playing ${processTypeLabel(stamps, safeType)}`
                    : "Scrub steps or types"
                  : hasTypes
                    ? "Switch type tracks"
                    : "Scrub to explore"}
              </p>
            </div>
          </header>

          <div className="ii1-process__board">
            {hasTypes || canAddProcess ? (
              <aside className="ii1-process__y" aria-label="Type tracks">
                <div className="ii1-process__y-stack" role="list">
                  {Array.from({ length: Math.max(1, typeCount) }, (_, i) => {
                    const on = i === safeType;
                    const cell = cellAt(stamps, safeStep, i);
                    const label = processTypeLabel(stamps, i);
                    return (
                      <div key={`type-${i}`} className="ii1-process__y-item">
                        <button
                          type="button"
                          role="listitem"
                          className={`ii1-process__y-cell${on ? " is-active" : ""}${
                            cell ? "" : " is-empty"
                          }`}
                          onClick={() => selectType(i)}
                          aria-label={label}
                          aria-current={on ? "true" : undefined}
                          title={label}
                        >
                          {cell?.url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={cell.url} alt="" />
                          ) : (
                            <span className="ii1-process__cell-empty" />
                          )}
                        </button>
                        <p className="ii1-process__type-label">{label}</p>
                      </div>
                    );
                  })}
                  {canAddProcess ? (
                    <div className="ii1-process__y-item">
                      <button
                        type="button"
                        className="ii1-process__y-cell ii1-process__axis-add"
                        onClick={() => beginProcessPick("y")}
                        disabled={continuingProcess || typeCount >= II1_PROCESS_MAX_TYPES}
                        aria-label="Add type track"
                        title={
                          typeCount >= II1_PROCESS_MAX_TYPES
                            ? `Max ${II1_PROCESS_MAX_TYPES} types`
                            : "Add type (Y)"
                        }
                      >
                        <span aria-hidden>+</span>
                      </button>
                      <p className="ii1-process__type-label">Add</p>
                    </div>
                  ) : null}
                </div>
                <div className="ii1-process__y-rail">
                  <button
                    type="button"
                    className="ii1-process__rail-btn"
                    aria-label="Previous type"
                    disabled={safeType <= 0}
                    onClick={() => nudgeType(-1)}
                  >
                    <Chevron dir="up" />
                  </button>
                  <input
                    type="range"
                    className="ii1-process__y-range"
                    min={0}
                    max={Math.max(0, typeCount - 1)}
                    step={1}
                    value={safeType}
                    aria-label="Slide type tracks"
                    aria-valuetext={processTypeLabel(stamps, safeType)}
                    onChange={(e) => selectType(Number(e.target.value))}
                  />
                  <button
                    type="button"
                    className="ii1-process__rail-btn"
                    aria-label="Next type"
                    disabled={safeType >= typeCount - 1}
                    onClick={() => nudgeType(1)}
                  >
                    <Chevron dir="down" />
                  </button>
                </div>
              </aside>
            ) : null}

            <div className="ii1-process__x">
              <div className="ii1-process__x-stack" role="list" aria-label="Process timeline">
                {stamps.map((s, i) => {
                  const on = i === safeStep;
                  const cell = cellAt(stamps, i, safeType);
                  const thumb = cell ?? s.face;
                  return (
                    <div key={s.id} className="ii1-process__x-item" role="listitem">
                      {i > 0 ? <span className="ii1-process__x-link" aria-hidden /> : null}
                      <button
                        type="button"
                        className={`ii1-process__x-cell${on ? " is-active" : ""}${
                          cell ? "" : " is-empty"
                        }`}
                        onClick={() => selectStep(i)}
                        aria-label={`${padIndex(i)} ${s.label ?? thumb.label ?? "step"}`}
                        aria-current={on ? "true" : undefined}
                      >
                        {thumb.url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={thumb.url} alt="" />
                        ) : (
                          <span className="ii1-process__cell-empty" />
                        )}
                      </button>
                    </div>
                  );
                })}
                {canAddProcess ? (
                  <div className="ii1-process__x-item" role="listitem">
                    {stamps.length > 0 ? <span className="ii1-process__x-link" aria-hidden /> : null}
                    <button
                      type="button"
                      className="ii1-process__x-cell ii1-process__axis-add"
                      onClick={() => beginProcessPick("x")}
                      disabled={continuingProcess || stamps.length >= II1_PROCESS_MAX_STEPS}
                      aria-label="Add process step"
                      title={
                        stamps.length >= II1_PROCESS_MAX_STEPS
                          ? `Max ${II1_PROCESS_MAX_STEPS} steps`
                          : `Add step on ${processTypeLabel(stamps, safeType)}`
                      }
                    >
                      <span aria-hidden>+</span>
                    </button>
                  </div>
                ) : null}
              </div>
            </div>

            <div className="ii1-process__x-rail">
              <button
                type="button"
                className="ii1-process__rail-btn"
                aria-label="Previous step"
                disabled={nextFilledStepOnType(stamps, safeType, safeStep, -1, false) == null}
                onClick={() => nudgeStep(-1)}
              >
                <Chevron dir="left" />
              </button>
              <input
                type="range"
                className="ii1-process__x-range"
                min={0}
                max={Math.max(0, stamps.length - 1)}
                value={safeStep}
                aria-label="Slide process timeline"
                onChange={(e) => selectStep(Number(e.target.value))}
              />
              <button
                type="button"
                className="ii1-process__rail-btn"
                aria-label="Next step"
                disabled={nextFilledStepOnType(stamps, safeType, safeStep, 1, false) == null}
                onClick={() => nudgeStep(1)}
              >
                <Chevron dir="right" />
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {canAddProcess ? (
        <div className="ii1-process-continue">
          <input
            ref={processFileRef}
            type="file"
            accept="image/*,video/*"
            className="ii1-process-continue__file"
            onChange={(e) => void onProcessFilePicked(e.target.files?.[0] ?? null)}
          />
          <p className="ii1-process-continue__hint">
            {continuingProcess
              ? "Uploading…"
              : appendAxis === "y"
                ? `Next capture adds a type (Y). Max ${II1_PROCESS_MAX_TYPES}.`
                : hasProcess
                  ? `Next capture adds a step on ${processTypeLabel(stamps, safeType)} (X).`
                  : "Add a step (X timeline) or a type track (Y)."}
          </p>
          <div className="ii1-process-continue__row">
            <button
              type="button"
              className={`ii1-process-continue__btn${appendAxis === "x" ? " is-active" : ""}`}
              disabled={continuingProcess || stamps.length >= II1_PROCESS_MAX_STEPS}
              onClick={() => beginProcessPick("x")}
              title={
                stamps.length >= II1_PROCESS_MAX_STEPS
                  ? `Max ${II1_PROCESS_MAX_STEPS} steps`
                  : "Add step (X)"
              }
            >
              Add step
            </button>
            <button
              type="button"
              className={`ii1-process-continue__btn${appendAxis === "y" ? " is-active" : ""}`}
              disabled={continuingProcess || typeCount >= II1_PROCESS_MAX_TYPES}
              onClick={() => beginProcessPick("y")}
              title={
                typeCount >= II1_PROCESS_MAX_TYPES
                  ? `Max ${II1_PROCESS_MAX_TYPES} types`
                  : "Add type (Y)"
              }
            >
              Add type
            </button>
            <button
              type="button"
              className="ii1-process-continue__btn ii1-process-continue__btn--secondary"
              disabled={continuingProcess}
              onClick={() => beginProcessCamera(appendAxis, "photo")}
            >
              Camera
            </button>
            <button
              type="button"
              className="ii1-process-continue__btn ii1-process-continue__btn--secondary"
              disabled={continuingProcess}
              onClick={() => beginProcessCamera(appendAxis, "video")}
            >
              Video
            </button>
          </div>
          {processError ? <p className="ii1-process-continue__error">{processError}</p> : null}
        </div>
      ) : null}

      {isOwnAuthor && !isDemo ? (
        <div className="ii1-collab-invite">
          <p className="ii1-collab-invite__label">Invite remake collaborator</p>
          <div className="ii1-collab-invite__row">
            <input
              className="ii1-collab-invite__input"
              value={collabHandle}
              onChange={(e) => setCollabHandle(e.target.value)}
              placeholder="@handle"
              aria-label="Collaborator handle"
            />
            <button
              type="button"
              className="ii1-process-continue__btn"
              disabled={collabBusy || !collabHandle.trim()}
              onClick={() => void inviteCollab()}
            >
              {collabBusy ? "Sending…" : "Invite"}
            </button>
          </div>
          {collabMsg ? <p className="ii1-collab-invite__msg">{collabMsg}</p> : null}
        </div>
      ) : null}

      <Ii1CameraCapture
        open={processCameraOpen}
        mode={processCameraMode}
        onClose={() => setProcessCameraOpen(false)}
        onCapture={(file) => {
          setProcessCameraOpen(false);
          void onProcessFilePicked(file);
        }}
      />

      {onDelete && !post.id.startsWith("ii1-demo-") ? (
        <button
          type="button"
          className="ii1-post__delete"
          onClick={() => onDelete(post.id)}
        >
          Remove
        </button>
      ) : null}

      {post.projectId ? (
        <ForkVaultModal
          open={forkOpen}
          onClose={() => setForkOpen(false)}
          parentProjectId={post.projectId}
          parentTitle={post.projectTitle}
        />
      ) : null}
    </article>
  );
}
