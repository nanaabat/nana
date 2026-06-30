/** Public portfolio + behind-the-scenes profile (client-first; API later). */

export type MomentVisibility = "public" | "private";

export type MomentKind = "media" | "project" | "live" | "behind";

export type MomentMediaKind = "photo" | "video";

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
}

export interface PublicProfile {
  handle: string;
  displayName: string;
  bio: string;
  avatarUrl?: string;
  /** Short line under handle on public feed */
  tagline: string;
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
