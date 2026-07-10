/** Three-chapter landing story branching types on Esi. */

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
  soft: "Inherit their CAD files. Rejoin your window. Fork their vault.",
} as const;

export const LANDING_CHAPTERS: ChapterStory[] = [
  {
    id: "inherit",
    tone: "green",
    railLabel: "Inherit",
    headline: "Inherit.",
    body: "Branch from the parent and you inherit their CAD files — geometry, materials, intent. Your branch opens with their work already loaded, not a blank page.",
  },
  {
    id: "rejoin",
    tone: "rose",
    railLabel: "Rejoin",
    headline: "Rejoin.",
    body: "On your branch, work the window alone. When it is ready, rejoin it to the main house. The trunk stays intact until you merge the part back in.",
  },
  {
    id: "fork",
    tone: "violet",
    railLabel: "Fork",
    headline: "Fork.",
    body: "Fork someone else's vault — contents and all — then build on top. License stays clear. Attribution travels with the branch.",
  },
];
