/** Three-chapter landing story — branching types on Esi. */

export type ChapterId = "inherit" | "rejoin" | "fork";

export type ChapterTone = "green" | "rose" | "violet";

export type ChapterStory = {
  id: ChapterId;
  tone: ChapterTone;
  headline: string;
  body: string;
  /** Short pill label on chapter rail */
  railLabel: string;
};

export const LANDING_CHAPTERS_INTRO = {
  strong: "Three chapters.",
  soft: "Inherit. Rejoin. Fork.",
} as const;

export const LANDING_CHAPTERS: ChapterStory[] = [
  {
    id: "inherit",
    tone: "green",
    railLabel: "Inherit",
    headline: "Inherit.",
    body: "Branch from parent. Geometry carries forward.",
  },
  {
    id: "rejoin",
    tone: "rose",
    railLabel: "Rejoin",
    headline: "Rejoin.",
    body: "Peel off. Work solo. Merge back.",
  },
  {
    id: "fork",
    tone: "violet",
    railLabel: "Fork",
    headline: "Fork.",
    body: "Build on theirs. Yours stays cited.",
  },
];
