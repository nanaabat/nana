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
  soft: "Inherit from parent. Rejoin the trunk. Fork with license.",
} as const;

export const LANDING_CHAPTERS: ChapterStory[] = [
  {
    id: "inherit",
    tone: "green",
    railLabel: "Inherit",
    headline: "Inherit.",
    body: "Branch from any save on the parent line. Geometry, materials, and intent carry forward. Child to grandchild, nothing starts from zero.",
  },
  {
    id: "rejoin",
    tone: "rose",
    railLabel: "Rejoin",
    headline: "Rejoin.",
    body: "Peel off the trunk and work solo. Explore a window, a roof, a risky idea with no live tie. When you're ready, merge back. Nothing is lost on either path.",
  },
  {
    id: "fork",
    tone: "violet",
    railLabel: "Fork",
    headline: "Fork.",
    body: "Build on their design. Start from a published project on Esi with a clear license. Your work stays protected. Theirs stays cited. Attribution baked into the branch.",
  },
];
