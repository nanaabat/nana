/** Public portfolio + behind-the-scenes profile (client-first; API later). */

export type MomentVisibility = "public" | "private" | "followers" | "friends";

/** Audience labels for posting from Time Machine / Explore. */
export type MomentAudience = "everyone" | "followers" | "friends";

export function audienceToVisibility(audience: MomentAudience): MomentVisibility {
  if (audience === "followers") return "followers";
  if (audience === "friends") return "friends";
  return "public";
}

export function visibilityToAudience(visibility: MomentVisibility): MomentAudience | "private" {
  if (visibility === "followers") return "followers";
  if (visibility === "friends") return "friends";
  if (visibility === "private") return "private";
  return "everyone";
}

export type MomentKind = "media" | "project" | "live" | "behind";

export type MomentMediaKind = "photo" | "video";

/** Draft stamp from create-post (before DB ids). */
export type ProcessStampDraft = {
  label: string;
  faceMediaUrl?: string;
  faceMediaKind?: MomentMediaKind;
  options: Array<{
    label: string;
    mediaUrl: string;
    mediaKind?: MomentMediaKind;
    /** Y track index when sparse (defaults to array order). */
    sortOrder?: number;
    /** Owner crop: look 1 as "x y zoom", look 3 as a second triple when framed on its own. */
    focal?: string;
  }>;
  /**
   * Type track labels (Y), max 3. When `options` is empty, expand with inherited face media.
   * Free-text names (physical / digital / creator are examples only).
   */
  typeLabels?: string[];
  /**
   * When set (and `options` empty), place face media on this type track only (sparse Y).
   * Index 0 is the primary track. Used when continuing a process on a non-primary type.
   */
  typeIndex?: number;
};

/** Persisted process stamp loaded for II.I cards. */
export type ProcessStampRecord = {
  id: string;
  label: string;
  sortOrder: number;
  faceMediaUrl?: string;
  faceMediaKind?: MomentMediaKind;
  options: Array<{
    id: string;
    label: string;
    mediaUrl: string;
    mediaKind?: MomentMediaKind;
    sortOrder: number;
    /** Owner crop: look 1 as "x y zoom", look 3 as a second triple when framed on its own. */
    focal?: string;
  }>;
};

export interface ProfileMoment {
  id: string;
  kind: MomentKind;
  visibility: MomentVisibility;
  caption: string;
  createdAt: string;
  userId?: string;
  projectId?: string;
  projectTitle?: string;
  mediaUrl?: string;
  mediaKind?: MomentMediaKind;
  /** Multi-slide gallery; first slide mirrors mediaUrl when present. */
  mediaSlides?: Array<{ url: string; mediaKind: MomentMediaKind; sortOrder: number }>;
  stateCount?: number;
  /** CSS object-position for feed media framing */
  mediaObjectPosition?: string;
  /** Structured process chain. Empty/absent means single-photo: no rail, no stamps. */
  processStamps?: ProcessStampRecord[];
  /** lane_triptych: three friends, one lane each. */
  collabMode?: "none" | "lane_triptych";
  /** How this card should look on the feed when 2+ lanes exist. */
  feedLayout?: "single" | "triptych";
  collage?: "ribbon" | "strip" | "tower" | "hero-right" | "cap" | "base";
  /** Stored frame ratio id (4:5, 1:1, 16:9, 9:16, 1.43:1, 1.90:1, 2.39:1). */
  aspect?: string;
  /** Present when this row is not the profile owner's own post (tag / collab). */
  author?: {
    handle: string;
    displayName: string;
    avatarUrl?: string;
    timeMachineMark?: boolean;
  };
  laneAssignments?: Array<{
    typeIndex: number;
    userId: string;
    handle?: string;
    displayName?: string;
    avatarUrl?: string;
  }>;
  /** Accepted whole-post / lane co-authors for header bubbles. */
  collaborators?: Array<{
    userId: string;
    handle?: string;
    displayName?: string;
    avatarUrl?: string;
  }>;
  /** Set when the owner appends a stamp after publish (Continue/Start process). */
  processUpdatedAt?: string;
  /** Source moment when this row is a media fork. */
  forkParentMomentId?: string | null;
  /** Parent post author when this row is a media fork (enriched on load). */
  forkParentAuthor?: {
    handle: string;
    displayName: string;
    avatarUrl?: string;
    userId?: string;
  };
  /** Soft-hide from feeds and profile. Null/undefined = live. */
  archivedAt?: string | null;
  /** Owner pin for profile Pinned tab (IG-style). */
  pinnedAt?: string | null;
  likes?: number;
  saves?: number;
  reposts?: number;
  forks?: number;
  comments?: number;
  /** Impression / view count (owner-facing insights). */
  views?: number;
  taggedPeople?: Array<{
    userId: string;
    handle: string;
    displayName: string;
    x?: number;
    y?: number;
    cellKey?: string;
  }>;
}

export interface PublicProfile {
  handle: string;
  displayName: string;
  bio: string;
  avatarUrl?: string;
  /** Short line under handle on public feed */
  tagline: string;
  /** CSS object-position for avatar, e.g. "50% 30%" */
  avatarObjectPosition?: string;
  /** Custom line on public pulse section */
  pulseNote?: string;
  /** Paid / beta / admin Time Machine mark (never for free). */
  timeMachineMark?: boolean;
}

export interface PrivateProfile {
  studioNote: string;
  defaultVaultVisibility: "private" | "unlisted" | "public";
  /** When true, streak + heatmap appear on the public portfolio page. */
  pulsePublic: boolean;
  /** Raw DB pin ids (may include cleared sentinel). Empty = never customized. */
  pinnedProjectIds?: string[];
}

/** Anonymized activity shown on public profiles when pulse is enabled. */
export type PublicPulseSummary = {
  activeDays: number;
  currentStreakDays: number;
  longestStreakDays: number;
  days: { date: string; count: number; events?: number }[];
};

export interface EsiProfileState {
  public: PublicProfile;
  private: PrivateProfile;
  moments: ProfileMoment[];
}
