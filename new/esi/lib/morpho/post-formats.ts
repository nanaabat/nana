/** ESI II.I post format tokens: aspect × media for the public feed card. */

import type { Ii1MediaFocal } from "@/lib/morpho/media-focal";

export const II1_BRAND = {
  mark: "II.I",
  name: "ESI II.I",
  tagline: "Moments and process",
} as const;

/** Max type tracks (Y): variant over type. */
export const II1_PROCESS_MAX_TYPES = 3;
/** Max shared process steps (X): process over time. */
export const II1_PROCESS_MAX_STEPS = 20;

/**
 * Post frame ids. UI shows ratios only (no Portrait / Square labels).
 * `portrait` / `landscape` / `story` stay as stored aliases for 4:5, 16:9, 9:16.
 */
export type Ii1Aspect =
  | "portrait"
  | "landscape"
  | "story"
  | "1:1"
  | "1.43:1"
  | "1.90:1"
  | "2.39:1";

export type Ii1AspectOption = {
  id: Ii1Aspect;
  ratio: string;
  css: string;
};

/** Same feed width for every format. Height (length) follows the ratio. */
export const II1_FEED_FRAME_WIDTH = "28rem";

export const II1_ASPECT_OPTIONS: readonly Ii1AspectOption[] = [
  { id: "portrait", ratio: "4:5", css: "4 / 5" },
  { id: "1:1", ratio: "1:1", css: "1 / 1" },
  { id: "story", ratio: "9:16", css: "9 / 16" },
  { id: "landscape", ratio: "16:9", css: "16 / 9" },
  { id: "1.43:1", ratio: "1.43:1", css: "143 / 100" },
  { id: "1.90:1", ratio: "1.90:1", css: "19 / 10" },
  { id: "2.39:1", ratio: "2.39:1", css: "239 / 100" },
] as const;

const ASPECT_ALIASES: Record<string, Ii1Aspect> = {
  portrait: "portrait",
  "4:5": "portrait",
  "4/5": "portrait",
  landscape: "landscape",
  "16:9": "landscape",
  "16/9": "landscape",
  story: "story",
  "9:16": "story",
  "9/16": "story",
  square: "1:1",
  "1:1": "1:1",
  "1/1": "1:1",
  "1.43:1": "1.43:1",
  "1.43/1": "1.43:1",
  "1.90:1": "1.90:1",
  "1.9:1": "1.90:1",
  "1.90/1": "1.90:1",
  "2.39:1": "2.39:1",
  "2.39/1": "2.39:1",
  "2.35:1": "2.39:1",
};

export function normalizeIi1Aspect(raw: string | null | undefined): Ii1Aspect {
  const key = String(raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "");
  return ASPECT_ALIASES[key] ?? "portrait";
}

export function ii1AspectIsWide(aspect: Ii1Aspect): boolean {
  const id = normalizeIi1Aspect(aspect);
  return id === "landscape" || id === "1.43:1" || id === "1.90:1" || id === "2.39:1";
}
export type Ii1MediaKind = "image" | "video" | "pdf";

/** How 2+ faces tile on the feed. Same options for portrait and landscape. */
export type Ii1Collage =
  | "ribbon"
  | "strip"
  | "tower"
  | "hero-right"
  | "cap"
  | "base";

export type Ii1MediaStep = {
  id: string;
  url: string;
  mediaKind: Ii1MediaKind;
  label?: string;
  /** Owner crop for look 1. Viewers replay this. */
  focal?: Ii1MediaFocal;
  /** Owner crop for look 3. Independent of look 1. */
  focalMatrix?: Ii1MediaFocal;
};

/**
 * One shared step column on the process matrix (S).
 * `options[i]` is type track T(i+1) at this step (max 3). Sparse OK.
 */
export type Ii1ProcessStamp = {
  id: string;
  label?: string;
  /** Face for this step; usually options[0] / primary type. */
  face: Ii1MediaStep;
  /** Type tracks at this step (Y). Index 0 = t1 (primary). */
  options: Ii1MediaStep[];
};

export type Ii1PostAuthor = {
  handle: string;
  displayName?: string;
  avatarUrl?: string;
  timeMachineMark?: boolean;
};

export type Ii1ViewerRelation = "none" | "following" | "friend" | "hater" | "lover";

export type Ii1Post = {
  id: string;
  aspect: Ii1Aspect;
  mediaKind: Ii1MediaKind;
  main: Ii1MediaStep;
  /** Carousel slides; when absent, `main` is the only media. */
  slides?: Ii1MediaStep[];
  process: Ii1ProcessStamp[];
  caption: string;
  createdAt: string;
  author?: Ii1PostAuthor;
  href?: string;
  /** Esi vault id when this post is backed by a real project (enables Fork). */
  projectId?: string;
  projectTitle?: string;
  /**
   * True when Frame picker (+ create) chose the card ratio.
   * False / unset with projectId: chronicle/vault and other posts hug intrinsic media.
   */
  frameLocked?: boolean;
  /** Viewer may append process (owner, accepted collab, or vault collaborator). */
  canAddProcess?: boolean;
  /** Assigned T lane for lane collab (0-2). */
  assignedLane?: number | null;
  likes?: number;
  saves?: number;
  reposts?: number;
  forks?: number;
  comments?: number;
  /** Impression views; owner-only overlays on profile grid. */
  views?: number;
  /** When mediaKind is pdf: page images for book flip */
  pdfPages?: string[];
  pdfTitle?: string;
  /** Viewer↔author relationship for relationship-aware Explore feed. */
  viewerRelation?: Ii1ViewerRelation;
  /** True when viewer has a following edge (independent of stance). */
  viewerFollowing?: boolean;
  feedLens?: "counterview" | "devoted" | "circle" | null;
  /** True when the author appended a process stamp after the original publish. */
  processContinued?: boolean;
  /** Owner pin for profile Pinned tab. */
  pinnedAt?: string | null;
  /** When set, this card is a reshare of another public moment. */
  repostOf?: {
    targetId: string;
    originalHandle?: string;
  };
  /** When set, this card surfaces a like from someone you follow. */
  likedOf?: {
    targetId: string;
    originalHandle?: string;
  };
  /** Three-lane friend collab: triptych view instead of single main. */
  collabMode?: "none" | "lane_triptych";
  /** Owner chose 3-up on feed; viewers can still toggle. */
  feedLayout?: "single" | "triptych";
  /** How 2+ faces tile when collage look is on. */
  collage?: Ii1Collage;
  laneAssignments?: Array<{
    typeIndex: number;
    userId: string;
    handle?: string;
    displayName?: string;
    avatarUrl?: string;
  }>;
  /**
   * Accepted whole-post / lane co-authors (excluding primary author).
   * Used for header avatar bubbles; distinct from taggedPeople and fork attribution.
   */
  collaborators?: Array<{
    userId: string;
    handle?: string;
    displayName?: string;
    avatarUrl?: string;
  }>;
  /** Viewer's fork of linked vault (Zip rejoin). */
  viewerForkProjectId?: string;
  /** Latest Zip request for viewerForkProjectId. */
  viewerZipStatus?: "open" | "accepted" | "declined" | "conflicted";
  /** Who reposted this card into the viewer feed (original stays in author). */
  repostedBy?: Ii1PostAuthor & { userId?: string };
  /** Who liked (following surfacing). */
  likedBy?: Ii1PostAuthor & { userId?: string };
  /** Source moment when this post is a media fork. */
  forkParentMomentId?: string;
  /** Handle of the original author when forked from another post. */
  forkParentHandle?: string;
  /** Avatar of the original author (header fork-from circle). */
  forkParentAvatarUrl?: string;
  forkParentDisplayName?: string;
  /** Private fork row waiting for publish. */
  isForkDraft?: boolean;
  taggedPeople?: Array<{
    userId: string;
    handle: string;
    displayName: string;
    x?: number;
    y?: number;
    cellKey?: string;
  }>;
};

export const II1_ASPECT_RATIO: Record<Ii1Aspect, string> = {
  portrait: "4 / 5",
  landscape: "16 / 9",
  story: "9 / 16",
  "1:1": "1 / 1",
  "1.43:1": "143 / 100",
  "1.90:1": "19 / 10",
  "2.39:1": "239 / 100",
};

export const II1_MAIN_MAX_WIDTH: Record<Ii1Aspect, string> = {
  portrait: II1_FEED_FRAME_WIDTH,
  landscape: II1_FEED_FRAME_WIDTH,
  story: II1_FEED_FRAME_WIDTH,
  "1:1": II1_FEED_FRAME_WIDTH,
  "1.43:1": II1_FEED_FRAME_WIDTH,
  "1.90:1": II1_FEED_FRAME_WIDTH,
  "2.39:1": II1_FEED_FRAME_WIDTH,
};

/**
 * Frame picker (+ create) locks card ratio.
 * Chronicle/vault posts (projectId) hug intrinsic media — no white letterbox.
 */
export function ii1PostFrameLocked(
  post: Pick<Ii1Post, "frameLocked" | "projectId">,
): boolean {
  if (typeof post.frameLocked === "boolean") return post.frameLocked;
  /* Vault-backed / Chronicle publish always carries projectId → hug. */
  return !post.projectId;
}

export function stampOptions(stamp: Ii1ProcessStamp): Ii1MediaStep[] {
  const options = Array.isArray(stamp?.options) ? stamp.options : [];
  if (options.length > 0) return options.slice(0, II1_PROCESS_MAX_TYPES);
  return stamp?.face ? [stamp.face] : [];
}

/** Clamp a process matrix to 3 types × 20 steps. */
export function clampProcessStamps(stamps: Ii1ProcessStamp[] | null | undefined): Ii1ProcessStamp[] {
  if (!Array.isArray(stamps) || stamps.length === 0) return [];
  return stamps.slice(0, II1_PROCESS_MAX_STEPS).map((s) => ({
    ...s,
    options: stampOptions(s),
  }));
}

export function processTypeCount(stamps: Ii1ProcessStamp[]): number {
  let max = 0;
  for (const s of stamps) {
    const opts = stampOptions(s);
    // Length keeps sparse holes (e.g. only T2 filled → length 2).
    max = Math.max(max, opts.length);
    for (let i = 0; i < opts.length; i++) {
      if (opts[i]?.url) max = Math.max(max, i + 1);
    }
  }
  if (stamps.length === 0) return 0;
  return Math.min(II1_PROCESS_MAX_TYPES, Math.max(1, max));
}

/** Highest type index that already has at least one filled cell, or -1. */
export function highestFilledTypeIndex(stamps: Ii1ProcessStamp[]): number {
  let max = -1;
  for (const s of stamps) {
    const opts = stampOptions(s);
    for (let i = 0; i < opts.length; i++) {
      if (opts[i]?.url) max = Math.max(max, i);
    }
  }
  return max;
}

export function processTypeLabel(stamps: Ii1ProcessStamp[], typeIndex: number): string {
  for (const s of stamps) {
    const opt = stampOptions(s)[typeIndex];
    if (opt?.label?.trim()) return opt.label.trim();
  }
  return `T${typeIndex + 1}`;
}

export function cellAt(
  stamps: Ii1ProcessStamp[],
  stepIndex: number,
  typeIndex: number,
): Ii1MediaStep | null {
  const stamp = stamps[stepIndex];
  if (!stamp) return null;
  const opt = stampOptions(stamp)[typeIndex];
  if (!opt?.url) return null;
  return opt;
}

/**
 * Look 3 / filmstrip thumb grid: one URL (or null) per (type, step).
 * Empty TnSm holes stay null. Never borrows stamp.face or another lane.
 */
export function processFilmstripUrls(
  stamps: Ii1ProcessStamp[],
  typeCount?: number,
): Array<Array<string | null>> {
  const n = Math.max(1, typeCount ?? processTypeCount(stamps));
  return Array.from({ length: n }, (_, t) =>
    stamps.map((_, s) => cellAt(stamps, s, t)?.url?.trim() || null),
  );
}

export function filledStepIndicesOnType(stamps: Ii1ProcessStamp[], typeIndex: number): number[] {
  const out: number[] = [];
  for (let s = 0; s < stamps.length; s++) {
    if (cellAt(stamps, s, typeIndex)) out.push(s);
  }
  return out;
}

/** Latest filled moment on a type track (default Time Machine cursor). */
export function latestFilledStepOnType(stamps: Ii1ProcessStamp[], typeIndex: number): number {
  const filled = filledStepIndicesOnType(stamps, typeIndex);
  if (filled.length > 0) return filled[filled.length - 1]!;
  return Math.max(0, stamps.length - 1);
}

/**
 * Resolve (step, type) to a filled cell on the requested lane only.
 * Prefer exact; else nearest filled on that type with step ≤ target; else first filled on lane.
 * Never falls back to another T lane (sparse lanes stay isolated).
 */
export function resolveProcessCursor(
  stamps: Ii1ProcessStamp[],
  stepIndex: number,
  typeIndex: number,
): { step: number; type: number; media: Ii1MediaStep } | null {
  if (stamps.length === 0) return null;
  const typeCount = processTypeCount(stamps);
  const type = Math.max(0, Math.min(typeCount - 1, typeIndex));
  const step = Math.max(0, Math.min(stamps.length - 1, stepIndex));

  const exact = cellAt(stamps, step, type);
  if (exact) return { step, type, media: exact };

  const filled = filledStepIndicesOnType(stamps, type);
  if (filled.length === 0) return null;

  let best = filled[0]!;
  for (const s of filled) {
    if (s <= step) best = s;
    else break;
  }
  if (filled.every((s) => s > step)) best = filled[0]!;
  const media = cellAt(stamps, best, type);
  if (!media) return null;
  return { step: best, type, media };
}

/** Next filled step on a type when playing or swiping; wraps when `wrap`. */
export function nextFilledStepOnType(
  stamps: Ii1ProcessStamp[],
  typeIndex: number,
  fromStep: number,
  direction: 1 | -1,
  wrap = true,
): number | null {
  const filled = filledStepIndicesOnType(stamps, typeIndex);
  if (filled.length === 0) return null;
  if (direction === 1) {
    const next = filled.find((s) => s > fromStep);
    if (next != null) return next;
    return wrap ? filled[0]! : null;
  }
  const prev = [...filled].reverse().find((s) => s < fromStep);
  if (prev != null) return prev;
  return wrap ? filled[filled.length - 1]! : null;
}

/**
 * Feed / grid face: latest filled cell on primary type (t1).
 * Falls back to any latest filled cell, then null.
 */
export function primaryProcessFace(stamps: Ii1ProcessStamp[]): Ii1MediaStep | null {
  const onT1 = filledStepIndicesOnType(stamps, 0);
  if (onT1.length > 0) {
    const s = onT1[onT1.length - 1]!;
    return cellAt(stamps, s, 0);
  }
  for (let s = stamps.length - 1; s >= 0; s--) {
    const face = stamps[s]?.face;
    if (face?.url) return face;
  }
  return null;
}

export function showProcessBoard(stamps: Ii1ProcessStamp[]): boolean {
  return stamps.length > 1 || processTypeCount(stamps) > 1;
}

/** Render S×T matrix chrome even for single-stamp Explore teasers. */
export function showProcessMatrix(stamps: Ii1ProcessStamp[]): boolean {
  if (!Array.isArray(stamps) || stamps.length === 0) return false;
  return stamps.some((s) => {
    if (Boolean(s.face?.url?.trim())) return true;
    return stampOptions(s).some((o) => Boolean(o?.url?.trim()));
  });
}
