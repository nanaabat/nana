/** Three-chapter landing story. Ids stay stable so the flip motion does not change. */

export type ChapterId = "inherit" | "rejoin" | "fork";

export type ChapterTone = "green" | "rose" | "violet";

export type ChapterStory = {
  id: ChapterId;
  tone: ChapterTone;
  /** Eyebrow, middle dot, not an em dash. */
  kicker: string;
  headline: string;
  body: string;
  /** Short pill label on chapter rail */
  railLabel: string;
};

export const LANDING_CHAPTERS_INTRO = {
  strong: "Three chapters. Doud's got you.",
  soft: "",
} as const;

export const LANDING_CHAPTERS: ChapterStory[] = [
  {
    id: "inherit",
    tone: "green",
    kicker: "01 · REMEMBER",
    railLabel: "Remember",
    headline: "Nothing worth keeping gets lost.",
    body: "Doud keeps the moments behind your work within reach as it changes.",
  },
  {
    id: "rejoin",
    tone: "rose",
    kicker: "02 · UNDERSTAND",
    railLabel: "Understand",
    headline: "Know what changed.",
    body: "Compare moments in your work and see how one became the next.",
  },
  {
    id: "fork",
    tone: "violet",
    kicker: "03 · EXPLORE",
    railLabel: "Explore",
    headline: "Try anything. Lose nothing.",
    body: "Go back, branch out, and take an idea somewhere new without destroying where you are.",
  },
];
