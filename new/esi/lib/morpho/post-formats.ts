/** ESI II.I post format tokens: aspect × media for the public feed card. */

export const II1_BRAND = {
  mark: "II.I",
  name: "ESI II.I",
  tagline: "social feel + process chain",
} as const;

export type Ii1Aspect = "portrait" | "landscape" | "story";
export type Ii1MediaKind = "image" | "video" | "pdf";

export type Ii1MediaStep = {
  id: string;
  url: string;
  mediaKind: Ii1MediaKind;
  label?: string;
};

/**
 * One timestamp on the horizontal process strip.
 * Vertical scrub only changes `options` at this stamp: the strip stays put.
 */
export type Ii1ProcessStamp = {
  id: string;
  label?: string;
  /** Face shown on the horizontal process chain */
  face: Ii1MediaStep;
  /** Behind-the-scenes / variants at this timestamp (vertical). Usually includes face first. */
  options: Ii1MediaStep[];
};

export type Ii1PostAuthor = {
  handle: string;
  displayName?: string;
  avatarUrl?: string;
};

export type Ii1ViewerRelation = "none" | "following" | "friend" | "hater" | "lover";

export type Ii1Post = {
  id: string;
  aspect: Ii1Aspect;
  mediaKind: Ii1MediaKind;
  main: Ii1MediaStep;
  process: Ii1ProcessStamp[];
  caption: string;
  createdAt: string;
  author?: Ii1PostAuthor;
  href?: string;
  /** Esi vault id when this post is backed by a real project (enables Fork). */
  projectId?: string;
  projectTitle?: string;
  likes?: number;
  saves?: number;
  reposts?: number;
  forks?: number;
  comments?: number;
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
};

export const II1_ASPECT_RATIO: Record<Ii1Aspect, string> = {
  portrait: "4 / 5",
  landscape: "16 / 9",
  story: "9 / 16",
};

export const II1_MAIN_MAX_WIDTH: Record<Ii1Aspect, string> = {
  portrait: "28rem",
  landscape: "42rem",
  story: "24rem",
};

export function stampOptions(stamp: Ii1ProcessStamp): Ii1MediaStep[] {
  if (stamp.options.length > 0) return stamp.options;
  return [stamp.face];
}
