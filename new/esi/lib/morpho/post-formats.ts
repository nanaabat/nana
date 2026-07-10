/** ESI II.I post format tokens — aspect × media for the public feed card. */

export const II1_BRAND = {
  mark: "II.I",
  name: "ESI II.I",
  tagline: "Person. Design. Process.",
} as const;

export type Ii1Aspect = "portrait" | "landscape" | "story";
export type Ii1MediaKind = "image" | "video" | "pdf";
export type Ii1LaneId = "design" | "bts" | (string & {});

export type Ii1MediaStep = {
  id: string;
  url: string;
  mediaKind: Ii1MediaKind;
  label?: string;
};

export type Ii1ProcessLane = {
  id: Ii1LaneId;
  label: string;
  steps: Ii1MediaStep[];
};

export type Ii1PostAuthor = {
  handle: string;
  displayName?: string;
  avatarUrl?: string;
};

export type Ii1Post = {
  id: string;
  aspect: Ii1Aspect;
  mediaKind: Ii1MediaKind;
  /** Finished design shown in main (usually last design-lane step). */
  main: Ii1MediaStep;
  lanes: Ii1ProcessLane[];
  caption: string;
  createdAt: string;
  author?: Ii1PostAuthor;
  /** Optional vault / project deep link */
  href?: string;
  likes?: number;
  comments?: number;
};

export const II1_ASPECT_RATIO: Record<Ii1Aspect, string> = {
  portrait: "4 / 5",
  landscape: "16 / 9",
  story: "9 / 16",
};

/** Main frame max width per aspect (CSS). */
export const II1_MAIN_MAX_WIDTH: Record<Ii1Aspect, string> = {
  portrait: "28rem",
  landscape: "40rem",
  story: "24rem",
};

export function defaultLaneOrder(lanes: Ii1ProcessLane[]): Ii1ProcessLane[] {
  const rank = (id: string) => (id === "design" ? 0 : id === "bts" ? 1 : 2);
  return [...lanes].sort((a, b) => rank(a.id) - rank(b.id));
}
