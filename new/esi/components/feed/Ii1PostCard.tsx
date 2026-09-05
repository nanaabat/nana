"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FollowHandleButton } from "@/components/feed/FollowHandleButton";
import { Ii1CameraCapture, type Ii1CameraMode } from "@/components/feed/Ii1CameraCapture";
import { Ii1CollabInviteSheet } from "@/components/feed/Ii1CollabInviteSheet";
import { Ii1CommentsSheet } from "@/components/feed/Ii1CommentsSheet";
import { Ii1MediaCarousel } from "@/components/feed/Ii1MediaCarousel";
import { Ii1PdfBookFlip } from "@/components/feed/Ii1PdfBookFlip";
import { Ii1ProcessMatrix } from "@/components/feed/Ii1ProcessMatrix";
import { Ii1PhotoTagOverlay, type PhotoTag } from "@/components/feed/Ii1PhotoTagOverlay";
import { Ii1TagPeopleSheet } from "@/components/feed/Ii1TagPeopleSheet";
import { Ii1TriptychStage } from "@/components/feed/Ii1TriptychStage";
import { Ii1EngagementRail } from "@/components/feed/Ii1EngagementRail";
import { Ii1HeartIcon } from "@/components/feed/Ii1ActionIcons";
import { Ii1SendToDmSheet } from "@/components/feed/Ii1SendToDmSheet";
import { Ii1AnimatedMark } from "@/components/brand/Ii1AnimatedMark";
import { TimeMachineMark } from "@/components/feed/TimeMachineMark";
import { ForkVaultModal } from "@/components/projects/ForkVaultModal";
import { ZipVaultModal } from "@/components/projects/ZipVaultModal";
import { triptychCellsAtStep } from "@/lib/morpho/triptych-layout";
import { onHardNavClick } from "@/lib/nav/hard-navigate";
import { mainProfileHref } from "@/lib/ii1/line-profile";
import {
  formatIi1ProcessMediaHint,
  II1_PROCESS_MEDIA_ACCEPT,
  takeIi1LaneFiles,
  validateIi1ProcessFile,
} from "@/lib/media/ii1-process-media";
import { uploadIi1ProcessMedia } from "@/lib/media/ii1-s3-upload-client";
import { isLaneSeatTaken, processFillTypeIndex } from "@/lib/ii1/process-fill-type";
import { processStampsToIi1 } from "@/lib/morpho/moment-to-ii1";
import { focalForLook } from "@/lib/morpho/media-focal";
import {
  II1_ASPECT_RATIO,
  II1_MAIN_MAX_WIDTH,
  II1_PROCESS_MAX_STEPS,
  II1_PROCESS_MAX_TYPES,
  cellAt,
  clampProcessStamps,
  filledStepIndicesOnType,
  highestFilledTypeIndex,
  ii1PostFrameLocked,
  latestFilledStepOnType,
  nextFilledStepOnType,
  processTypeCount,
  resolveProcessCursor,
  showProcessBoard,
  type Ii1Post,
} from "@/lib/morpho/post-formats";
import type { ProcessStampRecord } from "@/types/profile";
import {
  canShowIi1Fork,
  goIi1ForkSignIn,
  II1_FORK_LABEL,
  ii1ForkDraftHref,
  requestIi1MediaFork,
} from "@/lib/ii1/fork-client";
import {
  formatIi1CollabHeaderNames,
  isIi1ForkAttribution,
  isIi1LikedSurfacingCard,
  isIi1RepostCard,
  resolveIi1AuthorStack,
  resolveIi1Collaborators,
  resolveIi1ForkParentPerson,
  resolveIi1HeaderAuthor,
} from "@/lib/ii1/post-authorship";
import {
  ii1ZipRailEnabled,
  ii1ZipShowPendingChip,
  resolveIi1ZipUiState,
} from "@/lib/ii1/zip-ui-state";
import { ii1WelcomeHref, requireIi1Account } from "@/lib/ii1/welcome-href";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";
import type { ShareViewPresentation } from "@/lib/social/share-modes";

type ProcessAppendAxis = "x" | "y" | "cell";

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
  /** When viewer has Time Machine, show tick on own posts even if author mark lagged. */
  viewerTimeMachineMark?: boolean;
  /** When false, Follow still shows and routes to login. */
  viewerSignedIn?: boolean;
  onDelete?: (id: string) => void;
  /** After owner archives; remove card from local lists. */
  onArchived?: (id: string) => void;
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
  /** Explore feed: open the full-screen process viewer. */
  onOpenImmersive?: () => void;
  /** Shared `/m/{id}` link presentation (`?view=`). */
  initialPresentation?: ShareViewPresentation;
  /** Film-strip / slide index from `?i=`. */
  initialStillIndex?: number | null;
  /** Process stamp id from `?stamp=`. */
  initialStampId?: string | null;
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

function AvatarBubble({
  person,
  fallback,
}: {
  person: { displayName?: string; handle?: string; avatarUrl?: string };
  fallback: string;
}) {
  const avatarSrc = sanitizeAvatarUrl(person.avatarUrl);
  return (
    <span className="ii1-post__avatar">
      {avatarSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={avatarSrc} alt="" />
      ) : (
        initials(person.displayName ?? person.handle ?? fallback)
      )}
    </span>
  );
}

function CollabHeaderNames({
  primary,
  collaborators,
}: {
  primary: string;
  collaborators: Array<{ displayName?: string; handle?: string }>;
}) {
  if (collaborators.length === 0) {
    return <span className="ii1-post__handle">{primary}</span>;
  }
  const first =
    collaborators[0].displayName || collaborators[0].handle || "Member";
  if (collaborators.length === 1) {
    return (
      <span className="ii1-post__handle">
        {primary}
        <span className="ii1-post__collab-and"> and </span>
        {first}
      </span>
    );
  }
  const second =
    collaborators[1].displayName || collaborators[1].handle || "Member";
  if (collaborators.length === 2) {
    return (
      <span className="ii1-post__handle">
        {primary}
        <span className="ii1-post__collab-and"> and </span>
        {first}
        <span className="ii1-post__collab-and"> and </span>
        {second}
      </span>
    );
  }
  return (
    <span className="ii1-post__handle">
      {primary}
      <span className="ii1-post__collab-and"> and </span>
      {first}
      <span className="ii1-post__collab-more"> +{collaborators.length - 1}</span>
    </span>
  );
}

function FeedAttributionRow({
  actor,
  verb,
}: {
  actor: { handle?: string; displayName?: string; avatarUrl?: string };
  verb: "reposted" | "loved";
}) {
  const label = (actor.displayName || actor.handle || "Member").trim();
  const handle = actor.handle;
  const avatarSrc = sanitizeAvatarUrl(actor.avatarUrl);
  const inner = (
    <>
      <span className="ii1-post__attrib-avatar" aria-hidden>
        {avatarSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarSrc} alt="" />
        ) : (
          initials(label)
        )}
      </span>
      <span className="ii1-post__attrib-text">
        <strong>{label}</strong> {verb}
      </span>
    </>
  );
  if (!handle) {
    return <div className="ii1-post__attrib">{inner}</div>;
  }
  return (
    <div className="ii1-post__attrib">
      <Link
        href={mainProfileHref(handle)}
        className="ii1-post__attrib-link"
        aria-label={`${label} profile`}
        prefetch
        onClick={(e) => e.stopPropagation()}
      >
        {inner}
      </Link>
    </div>
  );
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

export function Ii1PostCard({
  post,
  feedContext = "explore",
  profileHandle,
  showAuthor,
  viewerHandle = null,
  viewerTimeMachineMark = false,
  viewerSignedIn = false,
  onDelete,
  onArchived,
  liked: likedProp,
  saved: savedProp,
  reposted: repostedProp,
  onLike,
  onSave,
  onRepost,
  initialCommentsOpen = false,
  onProcessContinued,
  onOpenImmersive,
  initialPresentation,
  initialStillIndex = null,
  initialStampId = null,
}: Props) {
  const router = useRouter();
  const stamps = useMemo(() => clampProcessStamps(post.process), [post.process]);
  const typeCount = processTypeCount(stamps);
  const declaredLanes = Math.max(typeCount, post.laneAssignments?.length ?? 0);
  const [stepIndex, setStepIndex] = useState(() => latestFilledStepOnType(stamps, 0));
  const [typeIndex, setTypeIndex] = useState(0);
  const [liked, setLiked] = useState(Boolean(likedProp));
  const [saved, setSaved] = useState(Boolean(savedProp));
  const [reposted, setReposted] = useState(Boolean(repostedProp));
  const [likeCount, setLikeCount] = useState(post.likes ?? 0);
  const [saveCount, setSaveCount] = useState(post.saves ?? 0);
  const [repostCount, setRepostCount] = useState(post.reposts ?? 0);
  const [commentCount, setCommentCount] = useState(post.comments ?? 0);
  const [forkCount, setForkCount] = useState(post.forks ?? 0);
  const [lovePop, setLovePop] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [forkOpen, setForkOpen] = useState(false);
  const [forkBusy, setForkBusy] = useState(false);
  const [forkError, setForkError] = useState<string | null>(null);
  const [archiveBusy, setArchiveBusy] = useState(false);
  const [archivedGone, setArchivedGone] = useState(false);
  const [pinned, setPinned] = useState(Boolean(post.pinnedAt));
  const [pinBusy, setPinBusy] = useState(false);
  const [zipOpen, setZipOpen] = useState(false);
  const [localZipStatus, setLocalZipStatus] = useState<Ii1Post["viewerZipStatus"]>();
  const [commentsOpen, setCommentsOpen] = useState(Boolean(initialCommentsOpen));
  /** Play along S on the current type track; off until the user presses Play. Scrub pauses. */
  const [playing, setPlaying] = useState(false);
  const [swipeOrigin, setSwipeOrigin] = useState<{ x: number; y: number } | null>(null);
  const lastTapRef = useRef(0);
  const [continuingProcess, setContinuingProcess] = useState(false);
  const [processError, setProcessError] = useState<string | null>(null);
  const [processCameraOpen, setProcessCameraOpen] = useState(false);
  const [processCameraMode, setProcessCameraMode] = useState<Ii1CameraMode>("photo");
  /** Which matrix axis the next file/camera capture appends to. */
  const processAppendAxisRef = useRef<ProcessAppendAxis>("x");
  /** Target cell when filling a hole (axis=cell). */
  const fillTargetRef = useRef<{ step: number; type: number } | null>(null);
  /** After append, jump cursor once the parent refreshes stamps. */
  const pendingCursorRef = useRef<{ step: number; type: number } | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteSeed, setInviteSeed] = useState<{
    mode: "collaborator" | "lane" | "remake";
    lane: 1 | 2;
  }>({ mode: "collaborator", lane: 1 });
  const [tagOpen, setTagOpen] = useState(false);
  const [leaveBusy, setLeaveBusy] = useState(false);
  const [addChooser, setAddChooser] = useState<{
    axis: ProcessAppendAxis;
    cell?: { step: number; type: number };
  } | null>(null);
  const [taggedPeople, setTaggedPeople] = useState(post.taggedPeople ?? []);
  const [moreOpen, setMoreOpen] = useState(false);
  const [feedLook, setFeedLook] = useState<"single" | "triptych">(() =>
    post.feedLayout === "triptych" ? "triptych" : "single",
  );
  const [feedSignalMsg, setFeedSignalMsg] = useState<string | null>(null);
  /** Chronicle hug: intrinsic media ratio so the stage collapses (no black letterbox). */
  const [hugAr, setHugAr] = useState<string | undefined>(undefined);
  const moreWrapRef = useRef<HTMLDivElement>(null);
  const processFileRef = useRef<HTMLInputElement>(null);
  const articleRef = useRef<HTMLElement | null>(null);
  const impressedRef = useRef(false);

  useEffect(() => {
    pendingCursorRef.current = null;
    setStepIndex(latestFilledStepOnType(stamps, 0));
    setTypeIndex(0);
    setPlaying(false);
    setHugAr(undefined);
    if (initialPresentation === "playstrip" && post.slides && post.slides.length > 1) {
      setPlaying(true);
    }
    if (initialPresentation === "process" && stamps.length > 0) {
      setFeedLook("single");
      setPlaying(false);
    }
    if (initialStampId && stamps.length > 0) {
      const idx = stamps.findIndex((s) => s.id === initialStampId);
      if (idx >= 0) setStepIndex(idx);
    } else if (
      initialStillIndex != null &&
      initialStillIndex >= 0 &&
      stamps.length > 0 &&
      (initialPresentation === "process" || initialPresentation === "post")
    ) {
      setStepIndex(Math.min(initialStillIndex, stamps.length - 1));
    }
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
    if (!addChooser && !processCameraOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [addChooser, processCameraOpen]);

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

  useEffect(() => {
    setTaggedPeople(post.taggedPeople ?? []);
  }, [post.id, post.taggedPeople]);

  const hasProcess = stamps.length > 0;
  const boardVisible = showProcessBoard(stamps);
  const activeType = Math.max(0, Math.min(Math.max(typeCount, 1) - 1, typeIndex));
  const isLaneTriptych = post.collabMode === "lane_triptych";
  /* Process look (1 vs matrix) still applies when a PDF has stamps/lanes.
   * Page vs two-page spread lives on Ii1PdfBookFlip (1 / 2), separate from look. */
  const canMatrixLook = isLaneTriptych || declaredLanes >= 2 || stamps.length >= 2;
  const showMatrixLook = canMatrixLook && feedLook === "triptych";
  const cursor = resolveProcessCursor(stamps, stepIndex, activeType);
  const safeStep = showMatrixLook
    ? Math.max(0, Math.min(Math.max(stamps.length, 1) - 1, stepIndex))
    : cursor?.step ?? Math.max(0, Math.min(stamps.length - 1, stepIndex));
  const safeType = activeType;
  const displayMain = boardVisible ? cursor?.media : post.main;
  const activeStamp = stamps[safeStep];
  const filledOnType = filledStepIndicesOnType(stamps, safeType);

  useEffect(() => {
    if (!playing) return;
    if (showMatrixLook) {
      if (stamps.length < 2) return;
      const id = window.setInterval(() => {
        setStepIndex((prev) => (prev + 1) % stamps.length);
      }, 900);
      return () => window.clearInterval(id);
    }
    if (filledOnType.length < 2) return;
    const id = window.setInterval(() => {
      setStepIndex((prev) => {
        const next = nextFilledStepOnType(stamps, safeType, prev, 1, true);
        return next ?? prev;
      });
    }, 900);
    return () => window.clearInterval(id);
  }, [playing, showMatrixLook, filledOnType.length, safeType, stamps]);

  const authorPerson = resolveIi1HeaderAuthor(post);
  const handle = authorPerson?.handle ?? profileHandle;
  const displayName = (authorPerson?.displayName || handle || "").trim() || handle || "Member";
  const isOwnAuthor =
    Boolean(viewerHandle) &&
    Boolean(handle) &&
    viewerHandle!.toLowerCase() === handle!.toLowerCase();
  const authorHasTimeMachineMark =
    authorPerson?.timeMachineMark === true ||
    post.author?.timeMachineMark === true ||
    (isOwnAuthor && viewerTimeMachineMark);
  const shouldShowAuthor = showAuthor ?? feedContext === "explore";
  const isRepostCard = isIi1RepostCard(post);
  const isLikedSurfacing = isIi1LikedSurfacingCard(post);
  const zipUiState = resolveIi1ZipUiState({
    projectId: post.projectId,
    forkParentMomentId: post.forkParentMomentId,
    forkParentHandle: post.forkParentHandle,
    viewerForkProjectId: post.viewerForkProjectId,
    viewerZipStatus: localZipStatus ?? post.viewerZipStatus,
  });
  const isDemo = post.id.startsWith("ii1-demo-");
  const isRepostOrLikedOf = Boolean(post.repostOf || post.likedOf);
  const collaborators = resolveIi1Collaborators(post);
  const hasCollabAuthors = collaborators.length > 0;
  const authorStack = resolveIi1AuthorStack(post, { maxBubbles: 3 });
  const headerNames = hasCollabAuthors
    ? formatIi1CollabHeaderNames(
        { handle: handle ?? undefined, displayName, avatarUrl: authorPerson?.avatarUrl },
        collaborators,
        { maxNamed: 2 },
      )
    : displayName;
  const showForkAttribution = isIi1ForkAttribution(post) && !isRepostOrLikedOf;
  const forkParentPerson = showForkAttribution ? resolveIi1ForkParentPerson(post) : null;
  // Invite / Tag only for the process owner, never from a reshare card or demo.
  const canManagePeople = isOwnAuthor && !isDemo && !isRepostOrLikedOf;
  const viewerIsAcceptedCollab =
    !isOwnAuthor &&
    !isDemo &&
    !isRepostOrLikedOf &&
    Boolean(
      (viewerHandle &&
        post.collaborators?.some(
          (c) =>
            c.handle &&
            c.handle.toLowerCase() === viewerHandle.replace(/^@/, "").toLowerCase(),
        )) ||
        (isLaneTriptych && post.assignedLane != null && post.assignedLane > 0),
    );
  // Real append only for owner / collab. Demo chrome keeps + visible in local so lane UI is testable.
  const canAddProcess = (isOwnAuthor || Boolean(post.canAddProcess)) && !isDemo;
  const showAddChrome =
    canAddProcess || (isDemo && process.env.NODE_ENV === "development");
  const showAuthorFollow = shouldShowAuthor && Boolean(handle) && !isOwnAuthor && !isDemo;
  const showFork = canShowIi1Fork({ isDemo, isOwn: isOwnAuthor });
  const showMatrix = boardVisible || (showAddChrome && hasProcess);
  const triptychCells = useMemo(
    () => triptychCellsAtStep(stamps, safeStep, declaredLanes),
    [stamps, safeStep, declaredLanes],
  );

  const commentTargetId = post.repostOf?.targetId ?? post.likedOf?.targetId ?? post.id;
  const commentsEnabled = !commentTargetId.startsWith("ii1-demo-");

  function expandPost() {
    if (onOpenImmersive) {
      onOpenImmersive();
      return;
    }
    /* Shared framing: same pull-up sheet as Search via /m/{id} → Ii1PostSheet. */
    router.push(`/m/${encodeURIComponent(commentTargetId)}`);
  }

  async function setLook(next: "single" | "triptych") {
    setFeedLook(next);
    setPlaying(false);
    if (!isOwnAuthor || isDemo) return;
    try {
      await fetch(`/api/moments/${encodeURIComponent(post.id)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feedLayout: next }),
      });
    } catch {
      /* keep local toggle */
    }
  }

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

  useEffect(() => {
    if (!moreOpen) return;
    function onDocClick(e: MouseEvent) {
      if (!moreWrapRef.current?.contains(e.target as Node)) setMoreOpen(false);
    }
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, [moreOpen]);

  async function sendFeedSignal(signal: "more" | "less") {
    if (!viewerSignedIn) {
      window.location.href = ii1WelcomeHref({
        tab: "signin",
        next: typeof window !== "undefined" ? window.location.pathname : "/explore",
      });
      return;
    }
    setFeedSignalMsg(null);
    try {
      const res = await fetch("/api/explore/signals", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ momentId: commentTargetId, signal }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || "Could not update feed");
      setFeedSignalMsg(signal === "less" ? "We will show less like this." : "We will show more like this.");
      setMoreOpen(false);
    } catch (e) {
      setFeedSignalMsg(e instanceof Error ? e.message : "Could not update feed");
    }
  }

  function selectStep(index: number) {
    if (stamps.length === 0) return;
    setPlaying(false);
    if (showMatrixLook) {
      setStepIndex(Math.max(0, Math.min(stamps.length - 1, index)));
      return;
    }
    const resolved = resolveProcessCursor(stamps, index, safeType);
    setStepIndex(resolved?.step ?? index);
  }

  function selectType(index: number) {
    if (typeCount === 0) return;
    setPlaying(false);
    const clamped = Math.max(0, Math.min(typeCount - 1, index));
    setTypeIndex(clamped);
    const resolved = resolveProcessCursor(stamps, stepIndex, clamped);
    if (resolved) setStepIndex(resolved.step);
  }

  function selectCell(step: number, type: number) {
    setPlaying(false);
    setTypeIndex(Math.max(0, Math.min(typeCount - 1, type)));
    if (showMatrixLook) {
      setStepIndex(Math.max(0, Math.min(stamps.length - 1, step)));
      return;
    }
    const resolved = resolveProcessCursor(stamps, step, type);
    setStepIndex(resolved?.step ?? step);
  }

  function nudgeStep(direction: 1 | -1) {
    setPlaying(false);
    if (showMatrixLook) {
      const next = safeStep + direction;
      if (next < 0 || next >= stamps.length) return;
      setStepIndex(next);
      return;
    }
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
    if (!boardVisible) return;
    setSwipeOrigin({ x: clientX, y: clientY });
  }

  /**
   * Instagram-style per-post slides: horizontal = S (steps), vertical = T (lanes).
   * Stage claims both axes when multi-lane (`touch-action: none` via `.ii1-post--lanes`).
   * Single-lane keeps pan-y so the feed still scrolls from the photo.
   * Double-tap loves the post (Instagram).
   */
  function onStagePointerUp(clientX: number, clientY: number) {
    if (swipeOrigin == null || !boardVisible) {
      setSwipeOrigin(null);
      return;
    }
    const dx = clientX - swipeOrigin.x;
    const dy = clientY - swipeOrigin.y;
    setSwipeOrigin(null);
    const ax = Math.abs(dx);
    const ay = Math.abs(dy);
    if (ax < 40 && ay < 40) {
      const now = Date.now();
      if (now - lastTapRef.current < 320) {
        lastTapRef.current = 0;
        void toggleLove();
      } else {
        lastTapRef.current = now;
      }
      return;
    }
    // Need a clear winner so diagonal drags don't steal the wrong axis.
    if (ax >= ay * 1.15) {
      nudgeStep(dx < 0 ? 1 : -1);
      return;
    }
    if (ay >= ax * 1.15 && typeCount > 1) {
      nudgeType(dy < 0 ? -1 : 1);
    }
  }

  async function toggleLove() {
    if (isDemo) return;
    const guestNext = `/m/${commentTargetId}`;
    if (!requireIi1Account(viewerSignedIn, guestNext)) return;
    const next = !liked;
    setLiked(next);
    setLikeCount((c) => Math.max(0, c + (next ? 1 : -1)));
    if (next) {
      setLovePop(true);
      window.setTimeout(() => setLovePop(false), 700);
    }
    onLike?.(next);
    try {
      await fetch("/api/ii1/engagement", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "like", targetId: commentTargetId, on: next }),
      });
    } catch {
      /* optimistic */
    }
  }

  async function toggleRepost() {
    if (isDemo || post.likedOf || post.id.startsWith("ii1-demo-")) return;
    const guestNext = `/m/${commentTargetId}`;
    if (!requireIi1Account(viewerSignedIn, guestNext)) return;
    const next = !reposted;
    setReposted(next);
    setRepostCount((c) => Math.max(0, c + (next ? 1 : -1)));
    onRepost?.(next);
    try {
      const res = await fetch("/api/ii1/repost", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetId: commentTargetId, on: next }),
      });
      if (!res.ok) {
        setReposted(!next);
        setRepostCount((c) => Math.max(0, c + (next ? -1 : 1)));
      }
    } catch {
      setReposted(!next);
      setRepostCount((c) => Math.max(0, c + (next ? -1 : 1)));
    }
  }

  function openComments() {
    if (!commentsEnabled) return;
    const guestNext = `/m/${commentTargetId}`;
    if (!requireIi1Account(viewerSignedIn, guestNext)) return;
    setCommentsOpen(true);
  }

  function armProcessAppend(axis: ProcessAppendAxis, cell?: { step: number; type: number }): boolean {
    if (continuingProcess) return false;
    if (isDemo) {
      setProcessError("Demo board. Publish your own post to add process.");
      return false;
    }
    if (!requireIi1Account(viewerSignedIn, `/m/${commentTargetId}`)) return false;
    if (!canAddProcess) {
      setProcessError("Only the owner or invited collab can stamp this process.");
      return false;
    }
    if (axis === "x" && stamps.length >= II1_PROCESS_MAX_STEPS) {
      setProcessError(`This process already has ${II1_PROCESS_MAX_STEPS} stamps.`);
      return false;
    }
    if (axis === "y" && typeCount >= II1_PROCESS_MAX_TYPES) {
      setProcessError(`This process already has ${II1_PROCESS_MAX_TYPES} lanes.`);
      return false;
    }
    setProcessError(null);
    processAppendAxisRef.current = axis;
    fillTargetRef.current = axis === "cell" && cell ? cell : null;
    if (cell) {
      setStepIndex(cell.step);
      setTypeIndex(cell.type);
    }
    return true;
  }

  function beginProcessPick(axis: ProcessAppendAxis, cell?: { step: number; type: number }) {
    if (!armProcessAppend(axis, cell)) return;
    processFileRef.current?.click();
  }

  function openInviteSheet(seed?: { mode?: "collaborator" | "lane" | "remake"; lane?: 1 | 2 }) {
    setProcessError(null);
    setAddChooser(null);
    fillTargetRef.current = null;
    setInviteSeed({
      mode: seed?.mode ?? "collaborator",
      lane: seed?.lane === 2 ? 2 : 1,
    });
    setInviteOpen(true);
  }

  function beginFillEmptyCell(step: number, type: number) {
    // Empty T2/T3 on lane collab without @username: invite a person, do not dead-end on media stamp.
    if (
      canManagePeople &&
      isLaneTriptych &&
      type >= 1 &&
      type <= 2 &&
      !isLaneSeatTaken(post.laneAssignments ?? [], type)
    ) {
      openInviteSheet({ mode: "lane", lane: type === 2 ? 2 : 1 });
      return;
    }
    openAddChooser("cell", { step, type });
  }

  async function leaveCollaboration() {
    if (leaveBusy || isDemo) return;
    setLeaveBusy(true);
    setMoreOpen(false);
    try {
      const res = await fetch("/api/moments/collab-invites", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "leave", momentId: post.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setProcessError(
          (typeof data?.message === "string" && data.message) || "Could not leave collaboration",
        );
        return;
      }
      router.refresh();
    } catch {
      setProcessError("Could not leave collaboration");
    } finally {
      setLeaveBusy(false);
    }
  }

  function beginProcessCamera(
    axis: ProcessAppendAxis,
    mode: Ii1CameraMode,
    cell?: { step: number; type: number },
  ) {
    if (!armProcessAppend(axis, cell)) return;
    setProcessCameraMode(mode);
    setProcessCameraOpen(true);
  }

  function dismissAddChooser() {
    setAddChooser(null);
    fillTargetRef.current = null;
  }

  function openAddChooser(axis: ProcessAppendAxis, cell?: { step: number; type: number }) {
    if (continuingProcess) return;
    if (!requireIi1Account(viewerSignedIn, `/m/${commentTargetId}`)) return;
    if (isDemo) {
      setProcessError("Demo board. Publish your own post to add process.");
      return;
    }
    if (!canAddProcess) {
      setProcessError("Only the owner or invited collab can stamp this process.");
      return;
    }
    if (axis === "x" && stamps.length >= II1_PROCESS_MAX_STEPS) {
      setProcessError(`This process already has ${II1_PROCESS_MAX_STEPS} stamps.`);
      return;
    }
    if (axis === "y" && typeCount >= II1_PROCESS_MAX_TYPES) {
      setProcessError(`This process already has ${II1_PROCESS_MAX_TYPES} lanes.`);
      return;
    }
    setProcessError(null);
    if (cell) {
      setStepIndex(cell.step);
      setTypeIndex(cell.type);
    }
    setAddChooser({ axis, cell });
  }

  function confirmAddChooser(source: "library" | "camera") {
    if (!addChooser) return;
    const { axis, cell } = addChooser;
    setAddChooser(null);
    if (source === "library") beginProcessPick(axis, cell);
    else beginProcessCamera(axis, "photo", cell);
  }

  function addChooserTitle(axis: ProcessAppendAxis): string {
    if (axis === "y") return "Add a lane";
    if (axis === "cell") return "Stamp this empty cell";
    return "Add a stamp";
  }

  function addChooserDetail(axis: ProcessAppendAxis): string {
    if (axis === "y") {
      return "Opens a new lane after the last one. Camera clips max 60s.";
    }
    if (axis === "cell") {
      return "Stamps this hole in place. Extra library picks append on the lane (not replace). Camera clips max 60s.";
    }
    return "Appends after the tip on this lane. Camera clips max 60s.";
  }

  async function onProcessFilePicked(picked: FileList | File | null) {
    const files = picked instanceof File ? [picked] : Array.from(picked ?? []);
    if (files.length === 0 || isDemo) {
      fillTargetRef.current = null;
      if (processFileRef.current) processFileRef.current.value = "";
      return;
    }
    const axis = processAppendAxisRef.current;
    const fillTarget = fillTargetRef.current;
    setProcessError(null);
    const alreadyOnLane =
      axis === "y" ? 0 : filledStepIndicesOnType(stamps, fillTarget?.type ?? safeType).length;
    const valid: File[] = [];
    let skippedInvalid = 0;
    let firstInvalid: string | null = null;
    for (const file of files) {
      const check = validateIi1ProcessFile({
        contentType: file.type,
        byteSize: file.size,
        filename: file.name,
      });
      if (check.ok) valid.push(file);
      else {
        skippedInvalid += 1;
        if (!firstInvalid) firstInvalid = check.message;
      }
    }
    const taken = takeIi1LaneFiles(valid, alreadyOnLane);
    if (taken.kept.length === 0) {
      setProcessError(
        alreadyOnLane >= II1_PROCESS_MAX_STEPS
          ? `This lane already has ${II1_PROCESS_MAX_STEPS} moments`
          : firstInvalid || "Pick a photo or video from your library",
      );
      if (processFileRef.current) processFileRef.current.value = "";
      return;
    }
    const notes: string[] = [];
    if (taken.skipped > 0) {
      notes.push(
        `Added ${taken.kept.length}. ${taken.skipped} extra ${
          taken.skipped === 1 ? "file was" : "files were"
        } past the 20-moment cap.`,
      );
    }
    if (skippedInvalid > 0 && firstInvalid) {
      notes.push(
        `${skippedInvalid} ${skippedInvalid === 1 ? "file was" : "files were"} skipped (${firstInvalid}).`,
      );
    }
    if (notes.length > 0) setProcessError(notes.join(" "));
    setContinuingProcess(true);
    try {
      const form = new FormData();
      form.set("axis", axis);

      const uploaded = await Promise.all(
        taken.kept.map((file) => uploadIi1ProcessMedia(file, commentTargetId)),
      );
      uploaded.forEach((item, i) => {
        if (item.mode === "ref") {
          form.set(`process_file_ref_${i}`, item.mediaRef);
          form.set(`process_file_kind_${i}`, item.mediaKind);
        } else {
          form.set(`process_file_${i}`, item.file);
        }
      });

      if (axis === "cell" && fillTarget) {
        form.set("stepIndex", String(fillTarget.step));
        form.set(
          "typeIndex",
          String(
            processFillTypeIndex({
              fillTargetType: fillTarget.type,
              assignedLane: post.assignedLane,
              isOwner: isOwnAuthor,
              laneTriptych: isLaneTriptych,
            }),
          ),
        );
      } else if (axis === "y") {
        if (isLaneTriptych && !isOwnAuthor) {
          setProcessError("Only the owner adds lanes on lane collab posts.");
          return;
        }
        form.set(
          "typeLabel",
          `T${Math.min(II1_PROCESS_MAX_TYPES, Math.max(2, typeCount + 1))}`,
        );
        form.set("stepIndex", String(safeStep));
        const stampId = activeStamp?.id;
        if (stampId && !stampId.startsWith("ii1-")) {
          form.set("stampId", stampId);
        }
      } else {
        const process = uploaded.map((_, i) => ({
          label: stamps.length === 0 && i === 0 ? "UPDATE" : "STEP",
        }));
        form.set("process", JSON.stringify(process));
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
        setProcessError(
          /already filled/i.test(errMsg) && canManagePeople
            ? `${errMsg} To assign a person to a lane, open Collaborators and invite by @username.`
            : errMsg,
        );
        return;
      }
      const nextStamps = Array.isArray(data.processStamps) ? data.processStamps : [];
      const mapped = processStampsToIi1(commentTargetId, nextStamps, {
        url: post.main.url,
        mediaKind: post.mediaKind === "video" ? "video" : "image",
        label: post.main.label ?? "COMPLETE",
      });
      if (axis === "cell" && fillTarget) {
        pendingCursorRef.current = { step: fillTarget.step, type: fillTarget.type };
      } else if (axis === "y") {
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
      fillTargetRef.current = null;
      if (processFileRef.current) processFileRef.current.value = "";
    }
  }

  async function archivePost() {
    setMoreOpen(false);
    if (!isOwnAuthor || archiveBusy || post.id.startsWith("ii1-demo-")) return;
    setArchiveBusy(true);
    setFeedSignalMsg(null);
    try {
      const res = await fetch(`/api/moments/${encodeURIComponent(commentTargetId)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archived: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || "Could not archive");
      setArchivedGone(true);
      onArchived?.(commentTargetId);
      onDelete?.(commentTargetId);
    } catch (e) {
      setFeedSignalMsg(e instanceof Error ? e.message : "Could not archive");
    } finally {
      setArchiveBusy(false);
    }
  }

  async function togglePinPost() {
    setMoreOpen(false);
    if (!isOwnAuthor || pinBusy || post.id.startsWith("ii1-demo-")) return;
    setPinBusy(true);
    setFeedSignalMsg(null);
    try {
      const next = !pinned;
      const res = await fetch(`/api/moments/${encodeURIComponent(commentTargetId)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pinned: next }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || "Could not update pin");
      setPinned(next);
      setFeedSignalMsg(next ? "Pinned to profile" : "Unpinned");
    } catch (e) {
      setFeedSignalMsg(e instanceof Error ? e.message : "Could not update pin");
    } finally {
      setPinBusy(false);
    }
  }

  async function reportPost() {
    setMoreOpen(false);
    if (!viewerSignedIn) return;
    try {
      const res = await fetch("/api/social/report", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetKind: "moment",
          targetId: commentTargetId,
          reason: "other",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || "Report failed");
      setFeedSignalMsg("Report submitted. Thank you.");
    } catch (e) {
      setFeedSignalMsg(e instanceof Error ? e.message : "Report failed");
    }
  }

  async function blockAuthor() {
    setMoreOpen(false);
    if (!handle || !viewerSignedIn) return;
    try {
      const res = await fetch("/api/social/block", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handle, on: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || "Block failed");
      setFeedSignalMsg(`Blocked @${handle}. Their posts will leave your feed.`);
    } catch (e) {
      setFeedSignalMsg(e instanceof Error ? e.message : "Block failed");
    }
  }

  const collageFrame = II1_ASPECT_RATIO[post.aspect];
  const frameLocked = ii1PostFrameLocked(post);
  const stageStyle = (
    frameLocked
      ? {
          "--ii1-aspect": collageFrame,
          "--ii1-main-max": II1_MAIN_MAX_WIDTH[post.aspect],
        }
      : hugAr
        ? { "--ii1-hug-ar": hugAr }
        : {}
  ) as CSSProperties;

  const gallerySlides =
    !boardVisible && post.slides && post.slides.length > 0
      ? post.slides
      : displayMain?.url
        ? [displayMain]
        : [];

  const photoTags: PhotoTag[] = taggedPeople
    .filter((person) => person.x != null && person.y != null)
    .map((person) => ({
      userId: person.userId,
      handle: person.handle,
      displayName: person.displayName,
      x: person.x as number,
      y: person.y as number,
      cellKey: person.cellKey || `${safeType}-${safeStep}`,
    }));

  function onHugNaturalSize(width: number, height: number) {
    if (frameLocked || width <= 0 || height <= 0) return;
    const next = `${width} / ${height}`;
    setHugAr((prev) => (prev === next ? prev : next));
  }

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
    media = (
      <Ii1MediaCarousel
        slides={gallerySlides}
        alt={post.caption}
        onNaturalSize={frameLocked ? undefined : onHugNaturalSize}
      />
    );
  } else {
    media = (
      <div className="ii1-post__placeholder">
        <Ii1AnimatedMark mode="still" className="ii1-post__placeholder-live" />
        <strong>{post.caption || "Process"}</strong>
      </div>
    );
  }

  if (archivedGone) return null;

  return (
    <article
      ref={articleRef}
      className={`ii1-post${
        frameLocked ? ` ii1-post--${post.aspect}` : " ii1-post--natural"
      } ii1-post--${feedContext}${
        frameLocked ? " ii1-post--frame-locked" : " ii1-post--hug"
      }${
        showMatrixLook ? " ii1-post--triptych-look" : ""
      }${typeCount > 1 ? " ii1-post--lanes" : ""}${
        post.viewerRelation && post.viewerRelation !== "none" && post.viewerRelation !== "following"
          ? ` ii1-post--rel-${post.viewerRelation}`
          : ""
      }`}
      role="listitem"
      data-step={activeStamp?.id ?? "main"}
      data-type={safeType}
      data-relation={post.viewerRelation ?? "none"}
      data-lens={post.feedLens ?? undefined}
      data-frame={frameLocked ? "locked" : "hug"}
    >
      {isRepostCard && post.repostedBy ? (
        <FeedAttributionRow actor={post.repostedBy} verb="reposted" />
      ) : null}
      {isLikedSurfacing && post.likedBy ? (
        <FeedAttributionRow actor={post.likedBy} verb="loved" />
      ) : null}
      {lovePop ? (
        <span className="ii1-line-card__love-pop" aria-hidden>
          <Ii1HeartIcon filled />
        </span>
      ) : null}
      <header className="ii1-post__head">
        {shouldShowAuthor && handle ? (
          <div className="ii1-post__author-row">
            {(() => {
              const stack = (
                <span
                  className={`ii1-post__avatar-stack${hasCollabAuthors ? " is-collab" : ""}`}
                  aria-hidden
                >
                  {authorStack.map((person, idx) => (
                    <span
                      key={person.userId || person.handle || `a-${idx}`}
                      className="ii1-post__avatar-wrap"
                      style={{ zIndex: authorStack.length - idx }}
                    >
                      <AvatarBubble person={person} fallback={displayName} />
                    </span>
                  ))}
                </span>
              );
              const forkParentCircle =
                forkParentPerson?.handle && !isDemo ? (
                  <Link
                    href={mainProfileHref(forkParentPerson.handle)}
                    className="ii1-post__fork-parent"
                    aria-label={`@${forkParentPerson.handle} profile`}
                    prefetch
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="ii1-post__fork-parent-avatar" aria-hidden>
                      <AvatarBubble
                        person={forkParentPerson}
                        fallback={forkParentPerson.handle}
                      />
                    </span>
                  </Link>
                ) : forkParentPerson ? (
                  <span className="ii1-post__fork-parent" aria-hidden>
                    <span className="ii1-post__fork-parent-avatar">
                      <AvatarBubble
                        person={forkParentPerson}
                        fallback={forkParentPerson.handle || displayName}
                      />
                    </span>
                  </span>
                ) : null;
              const meta = (
                <span className="ii1-post__user-meta">
                  {isDemo ? (
                    <CollabHeaderNames primary={displayName} collaborators={collaborators} />
                  ) : (
                    <Link
                      href={mainProfileHref(handle)}
                      className="ii1-post__handle-link"
                      aria-label={
                        hasCollabAuthors ? `${headerNames} profile` : `${displayName} profile`
                      }
                      prefetch
                      onClick={(e) => e.stopPropagation()}
                    >
                      <CollabHeaderNames primary={displayName} collaborators={collaborators} />
                    </Link>
                  )}
                  {authorHasTimeMachineMark ? <TimeMachineMark className="ii1-post__tm-mark" /> : null}
                  {showForkAttribution ? (
                    <span className="ii1-post__attr-chip ii1-post__attr-chip--fork">Fork</span>
                  ) : null}
                  {forkParentCircle}
                  {ii1ZipShowPendingChip(zipUiState) ? (
                    <span className="ii1-post__attr-chip ii1-post__attr-chip--zip">Zip pending</span>
                  ) : null}
                  <span className="ii1-post__dot" aria-hidden>
                    ·
                  </span>
                  <time className="ii1-post__when" dateTime={post.createdAt}>
                    {relativeWhen(post.createdAt)}
                  </time>
                </span>
              );
              if (isDemo) {
                return (
                  <span className="ii1-post__user">
                    {stack}
                    {meta}
                  </span>
                );
              }
              return (
                <div className="ii1-post__user">
                  <Link
                    href={mainProfileHref(handle)}
                    className="ii1-post__avatar-link"
                    aria-label={
                      hasCollabAuthors ? `${headerNames} profile` : `${displayName} profile`
                    }
                    prefetch
                    onClick={(e) => e.stopPropagation()}
                  >
                    {stack}
                  </Link>
                  {meta}
                </div>
              );
            })()}
            {showAuthorFollow ? (
              <FollowHandleButton
                handle={handle}
                initialFollowing={Boolean(post.viewerFollowing) || post.viewerRelation === "following"}
                variant="inline"
                signedIn={viewerSignedIn}
                loginNext={`/m/${encodeURIComponent(post.id)}`}
              />
            ) : null}
          </div>
        ) : (
          <div className="ii1-post__user ii1-post__user--static">
            <Link href="/explore" className="ii1-post__mark" aria-label="II.I feed">
              <Ii1AnimatedMark mode="still" className="ii1-post__mark-live" />
            </Link>
            <time className="ii1-post__when" dateTime={post.createdAt}>
              {relativeWhen(post.createdAt)}
            </time>
          </div>
        )}
        <div className="ii1-post__more-wrap" ref={moreWrapRef}>
          {canMatrixLook ? (
            <button
              type="button"
              className="ii1-post__look"
              aria-pressed={showMatrixLook}
              aria-label={showMatrixLook ? "Show 1" : "Show 3"}
              title={showMatrixLook ? "Show 1" : "Show 3"}
              onClick={() => void setLook(showMatrixLook ? "single" : "triptych")}
            >
              {showMatrixLook ? "3" : "1"}
            </button>
          ) : null}
          <button
            type="button"
            className="ii1-post__expand ii1-post__head-tool"
            aria-label="Expand"
            onClick={expandPost}
          >
            ⤢
          </button>
          <button
            type="button"
            className="ii1-post__more"
            aria-label="More"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((o) => !o)}
          >
            ···
          </button>
          {moreOpen ? (
            <div className="ii1-post__menu" role="menu">
              <button
                type="button"
                className="ii1-post__menu-item ii1-post__menu-item--phone"
                role="menuitem"
                onClick={() => {
                  setMoreOpen(false);
                  expandPost();
                }}
              >
                Expand
              </button>
              {feedContext === "explore" && !isOwnAuthor ? (
                <>
                  <button
                    type="button"
                    className="ii1-post__menu-item"
                    role="menuitem"
                    onClick={() => void sendFeedSignal("more")}
                  >
                    More like this
                  </button>
                  <button
                    type="button"
                    className="ii1-post__menu-item"
                    role="menuitem"
                    onClick={() => void sendFeedSignal("less")}
                  >
                    Less like this
                  </button>
                </>
              ) : null}
              {canManagePeople ? (
                <>
                  <button
                    type="button"
                    className="ii1-post__menu-item"
                    role="menuitem"
                    onClick={() => {
                      setMoreOpen(false);
                      openInviteSheet({ mode: "collaborator", lane: 1 });
                    }}
                  >
                    Collaborators
                  </button>
                  <button
                    type="button"
                    className="ii1-post__menu-item"
                    role="menuitem"
                    onClick={() => {
                      setMoreOpen(false);
                      setProcessError(null);
                      setAddChooser(null);
                      fillTargetRef.current = null;
                      setTagOpen(true);
                    }}
                  >
                    Tag people
                  </button>
                </>
              ) : null}
              {viewerIsAcceptedCollab ? (
                <button
                  type="button"
                  className="ii1-post__menu-item"
                  role="menuitem"
                  disabled={leaveBusy}
                  onClick={() => void leaveCollaboration()}
                >
                  Leave collaboration
                </button>
              ) : null}
              {isOwnAuthor && !post.id.startsWith("ii1-demo-") ? (
                <>
                  <button
                    type="button"
                    className="ii1-post__menu-item"
                    role="menuitem"
                    disabled={pinBusy}
                    onClick={() => void togglePinPost()}
                  >
                    {pinned ? "Unpin from profile" : "Pin to profile"}
                  </button>
                  <button
                    type="button"
                    className="ii1-post__menu-item"
                    role="menuitem"
                    disabled={archiveBusy}
                    onClick={() => void archivePost()}
                  >
                    Archive
                  </button>
                </>
              ) : null}
              <button type="button" className="ii1-post__menu-item" role="menuitem" onClick={() => void reportPost()}>
                Report post
              </button>
              {handle && !isOwnAuthor ? (
                <button type="button" className="ii1-post__menu-item" role="menuitem" onClick={() => void blockAuthor()}>
                  Block @{handle}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </header>

      {feedSignalMsg ? <p className="ii1-post__feed-signal">{feedSignalMsg}</p> : null}

      {showMatrix ? (
        <Ii1ProcessMatrix
          stamps={stamps}
          stepIndex={safeStep}
          typeIndex={safeType}
          playing={playing}
          canAddProcess={showAddChrome}
          continuingProcess={continuingProcess}
          variant="card"
          look={showMatrixLook ? "matrix" : "single"}
          laneCount={declaredLanes}
          onSelectStep={selectStep}
          onSelectType={selectType}
          onSelectCell={selectCell}
          onNudgeStep={nudgeStep}
          onNudgeType={nudgeType}
          onTogglePlay={() => setPlaying((p) => !p)}
          onAddStep={showAddChrome ? () => openAddChooser("x") : undefined}
          onAddType={showAddChrome ? () => openAddChooser("y") : undefined}
          onFillEmptyCell={showAddChrome ? beginFillEmptyCell : undefined}
        >
          <div
            className={`ii1-post__stage${post.mediaKind === "pdf" ? " ii1-post__stage--book" : ""}${
              showMatrixLook && post.mediaKind !== "pdf" ? " ii1-post__stage--triptych" : ""
            }`}
            style={stageStyle}
            onPointerDown={(e) => {
              if (e.pointerType === "mouse" && e.button !== 0) return;
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                /* some browsers reject capture mid-gesture */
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
            <div
              className={`ii1-post__main${post.mediaKind === "pdf" ? " ii1-post__main--book" : ""}${
                showMatrixLook && post.mediaKind !== "pdf" ? " ii1-post__main--triptych" : ""
              }`}
            >
              {/* PDF keeps book page/spread (1/2). Process look still drives the matrix chrome around it. */}
              {showMatrixLook && post.mediaKind !== "pdf" ? (
                <Ii1TriptychStage
                  cells={triptychCells}
                  aspect={post.aspect}
                  lanes={post.laneAssignments}
                  activeLane={safeType}
                  onSelectLane={selectType}
                  collage={post.collage}
                  keepEmpty={false}
                  mediaFit={frameLocked ? "cover" : "contain"}
                  stepIndex={safeStep}
                  tags={photoTags}
                />
              ) : photoTags.length > 0 && post.mediaKind !== "pdf" ? (
                <Ii1PhotoTagOverlay tags={photoTags} cellKey={`${safeType}-${safeStep}`}>
                  {media}
                </Ii1PhotoTagOverlay>
              ) : (
                media
              )}
            </div>
          </div>
        </Ii1ProcessMatrix>
      ) : (
        <div
          className={`ii1-post__stage${post.mediaKind === "pdf" ? " ii1-post__stage--book" : ""}`}
          style={stageStyle}
        >
          <div className={`ii1-post__main${post.mediaKind === "pdf" ? " ii1-post__main--book" : ""}`}>
            {media}
          </div>
        </div>
      )}

      <Ii1EngagementRail
        variant="feed"
        liked={liked}
        saved={saved}
        reposted={reposted}
        likeCount={likeCount}
        commentCount={commentCount}
        saveCount={saveCount}
        repostCount={repostCount}
        forkCount={forkCount}
        hideCounts={isOwnAuthor}
        commentsEnabled={commentsEnabled}
        canRepost={!Boolean(post.likedOf) && !post.id.startsWith("ii1-demo-")}
        canFork={showFork}
        canJoin={ii1ZipRailEnabled(zipUiState)}
        zipPending={zipUiState === "pending"}
        onLove={() => {
          void toggleLove();
        }}
        onComment={openComments}
        onRepost={() => {
          void toggleRepost();
        }}
        onSend={() => setSendOpen(true)}
        onSave={() => {
          const next = !saved;
          setSaved(next);
          setSaveCount((c) => Math.max(0, c + (next ? 1 : -1)));
          onSave?.(next);
        }}
        onFork={() => {
          if (!viewerSignedIn) {
            goIi1ForkSignIn(`/m/${commentTargetId}`);
            return;
          }
          if (post.projectId) {
            setForkOpen(true);
            return;
          }
          if (forkBusy) return;
          setForkBusy(true);
          setForkError(null);
          void requestIi1MediaFork(commentTargetId)
            .then(({ id }) => {
              router.push(ii1ForkDraftHref(id));
            })
            .catch((err: unknown) => {
              setForkError(err instanceof Error ? err.message : "Could not Fork");
            })
            .finally(() => setForkBusy(false));
        }}
        onJoin={() => setZipOpen(true)}
      />
      {forkError ? <p className="ii1-process-continue__error">{forkError}</p> : null}

      {post.processContinued ? (
        <p className="ii1-post__repost-label ii1-post__continued-label">Continued the process</p>
      ) : null}

      {showForkAttribution ? (
        <p className="ii1-post__repost-label ii1-post__fork-label">
          Fork of
          {post.forkParentHandle ? (
            <>
              {" "}
              <Link href={mainProfileHref(post.forkParentHandle)}>
                @{post.forkParentHandle}
              </Link>
            </>
          ) : (
            " another post"
          )}
        </p>
      ) : null}

      {hasCollabAuthors && !showForkAttribution ? (
        <p className="ii1-post__repost-label ii1-post__collab-label">
          {post.collabMode === "lane_triptych"
            ? "Lane collab"
            : "Collaborators on this post"}
        </p>
      ) : null}

      {post.caption ? (
        <p className="ii1-post__caption">
          {handle && !isDemo ? (
            <Link
              href={mainProfileHref(handle)}
              className="ii1-post__caption-name"
              prefetch
              onClick={(e) => e.stopPropagation()}
            >
              {displayName}
            </Link>
          ) : handle ? (
            <span className="ii1-post__caption-name">{displayName}</span>
          ) : null}{" "}
          {post.caption}
        </p>
      ) : null}

      {post.projectId && !post.id.startsWith("ii1-demo-") ? (
        <div className="ii1-post__chronicle-row">
          <Link
            href={`/projects/${encodeURIComponent(post.projectId)}#chronicle`}
            className="ii1-post__chronicle-btn"
            onClick={(e) =>
              onHardNavClick(`/projects/${encodeURIComponent(post.projectId!)}#chronicle`, e)
            }
          >
            Chronicle
          </Link>
          <Link
            href={`/echo/seals?vault_id=${encodeURIComponent(post.projectId)}`}
            className="ii1-post__cad-link"
          >
            Seals
          </Link>
          {post.projectTitle ? (
            <span className="ii1-post__chronicle-title">{post.projectTitle}</span>
          ) : null}
        </div>
      ) : null}

      {taggedPeople.length > 0 ? (
        <p className="ii1-post__with">
          with{" "}
          {taggedPeople.map((person, i) => (
            <span key={person.userId}>
              {i > 0 ? ", " : ""}
              <Link
                href={mainProfileHref(person.handle)}
                className="ii1-post__with-handle"
                prefetch
              >
                @{person.handle}
              </Link>
            </span>
          ))}
        </p>
      ) : null}

      <Ii1SendToDmSheet
        open={sendOpen}
        onClose={() => setSendOpen(false)}
        postId={commentTargetId}
        authorHandle={handle || "ii1"}
        caption={post.caption}
        viewerSignedIn={viewerSignedIn}
        mediaUrl={(displayMain?.url || post.main.url || "").trim() || undefined}
        mediaFocal={focalForLook(displayMain ?? post.main, "single")}
        aspect={post.aspect}
        projectId={post.projectId}
        projectTitle={post.projectTitle}
        slideUrls={post.slides?.map((s) => s.url).filter(Boolean)}
        slideFrames={(post.slides ?? [])
          .filter((s) => Boolean(s.url))
          .map((s) => ({
            url: s.url,
            focal: focalForLook(s, "single"),
          }))}
        processThumbUrls={filledOnType
          .map((step) => cellAt(stamps, step, safeType)?.url)
          .filter((url): url is string => Boolean(url))
          .slice(0, 6)}
        processFrames={filledOnType
          .map((step) => {
            const media = cellAt(stamps, step, safeType);
            if (!media?.url) return null;
            return {
              url: media.url,
              focal: focalForLook(media, "single"),
            };
          })
          .filter((f): f is { url: string; focal: ReturnType<typeof focalForLook> } => Boolean(f))}
        activeSlideIndex={
          initialStillIndex != null && initialStillIndex >= 0 ? initialStillIndex : 0
        }
        activeProcessIndex={Math.max(0, filledOnType.indexOf(safeStep))}
        hasProcess={stamps.length > 0}
        stampId={activeStamp?.id && !activeStamp.id.startsWith("ii1-") ? activeStamp.id : null}
      />

      {commentsEnabled ? (
        <Ii1CommentsSheet
          open={commentsOpen}
          onClose={() => setCommentsOpen(false)}
          momentId={commentTargetId}
          postAuthorHandle={handle}
          projectId={post.projectId}
          projectTitle={post.projectTitle}
          viewerSignedIn={viewerSignedIn}
          loginNext={`/m/${commentTargetId}`}
          initialCount={commentCount}
          onCountChange={setCommentCount}
        />
      ) : null}

      {canManagePeople ? (
        <>
          <Ii1CollabInviteSheet
            open={inviteOpen}
            onClose={() => setInviteOpen(false)}
            momentId={post.id}
            typeCount={typeCount}
            initialMode={inviteSeed.mode}
            initialLane={inviteSeed.lane}
          />
          <Ii1TagPeopleSheet
            open={tagOpen}
            onClose={() => setTagOpen(false)}
            momentId={post.id}
            initial={taggedPeople}
            onSaved={(tags) => setTaggedPeople(tags)}
          />
        </>
      ) : null}

      {showAddChrome ? (
        <div className="ii1-process-continue">
          <input
            ref={processFileRef}
            type="file"
            accept={II1_PROCESS_MEDIA_ACCEPT}
            multiple
            className="ii1-process-continue__file"
            onChange={(e) => void onProcessFilePicked(e.target.files)}
          />
          {/* Keep media-slot errors off people sheets (tag / collaborators). */}
          {processError && !inviteOpen && !tagOpen ? (
            <p className="ii1-process-continue__error" role="status">
              {processError}
            </p>
          ) : null}
        </div>
      ) : null}

      {addChooser ? (
        <div className="ii1-add-chooser" role="dialog" aria-modal="true" aria-label="Add to process">
          <button
            type="button"
            className="ii1-add-chooser__backdrop"
            aria-label="Cancel"
            onClick={dismissAddChooser}
          />
          <div className="ii1-add-chooser__panel">
            <span className="ii1-add-chooser__grab" aria-hidden />
            <div className="ii1-add-chooser__head">
              <p className="ii1-add-chooser__title">{addChooserTitle(addChooser.axis)}</p>
              <button
                type="button"
                className="ii1-add-chooser__close"
                aria-label="Close"
                onClick={dismissAddChooser}
              >
                ×
              </button>
            </div>
            <p className="ii1-add-chooser__hint">
              {addChooserDetail(addChooser.axis)} {formatIi1ProcessMediaHint()}
            </p>
            <div className="ii1-add-chooser__row">
              <button
                type="button"
                className="ii1-process-continue__btn"
                onClick={() => confirmAddChooser("library")}
              >
                Library
              </button>
              <button
                type="button"
                className="ii1-process-continue__btn ii1-process-continue__btn--primary"
                onClick={() => confirmAddChooser("camera")}
              >
                Camera
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <Ii1CameraCapture
        open={processCameraOpen}
        mode={processCameraMode}
        onClose={() => {
          setProcessCameraOpen(false);
          fillTargetRef.current = null;
        }}
        onCapture={(file) => {
          setProcessCameraOpen(false);
          void onProcessFilePicked(file);
        }}
      />

      {isOwnAuthor && !post.id.startsWith("ii1-demo-") && (onDelete || onArchived) ? (
        <button
          type="button"
          className="ii1-post__delete"
          disabled={archiveBusy}
          onClick={() => void archivePost()}
        >
          Archive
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

      {post.viewerForkProjectId ? (
        <ZipVaultModal
          open={zipOpen}
          onClose={() => setZipOpen(false)}
          childProjectId={post.viewerForkProjectId}
          childTitle={post.projectTitle}
          onProposed={() => {
            setLocalZipStatus("open");
            setZipOpen(false);
          }}
        />
      ) : null}
    </article>
  );
}
