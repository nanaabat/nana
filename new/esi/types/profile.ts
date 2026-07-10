/** Public portfolio + behind-the-scenes profile (client-first; API later). */

export type MomentVisibility = "public" | "private";

export type MomentKind = "media" | "project" | "live" | "behind";

export type MomentMediaKind = "photo" | "video" | "pdf";

/** II.I locked frame for a process — set by the first big media posted. */
export type IiiViewRatio = "portrait" | "landscape" | "story";

export interface ProfileMoment {
  id: string;
  kind: MomentKind;
  visibility: MomentVisibility;
  caption: string;
  createdAt: string;
  projectId?: string;
  projectTitle?: string;
  mediaUrl?: string;
  mediaKind?: MomentMediaKind;
  stateCount?: number;
  /** CSS object-position for feed media framing */
  mediaObjectPosition?: string;
  /** Locked II.I frame for this moment / process */
  viewRatio?: IiiViewRatio;
  /** Raster page URLs for PDF booklet flip (optional; PDF url still in mediaUrl) */
  bookletPages?: string[];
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
}

export interface PrivateProfile {
  studioNote: string;
  defaultVaultVisibility: "private" | "unlisted" | "public";
  /** When true, streak + heatmap appear on the public portfolio page. */
  pulsePublic: boolean;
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
