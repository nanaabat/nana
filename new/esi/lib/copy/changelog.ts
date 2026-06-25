/**
 * Changelog — time-machine terminology for features + how to use them.
 * Landing cards + /changelog detail pages read from here.
 */

export type ChangelogEntry = {
  slug: string;
  /** Era marker on the timeline (e.g. II.I, Now, Guide) */
  era: string;
  date: string;
  dateLabel: string;
  title: string;
  teaser: string;
  /** What this feature is — plain language */
  whatItIs: string;
  /** Step-by-step — how to use it */
  howToUse: readonly string[];
};

export const ESI_CHANGELOG: readonly ChangelogEntry[] = [
  {
    slug: "pair-and-commit",
    era: "II.I",
    date: "2026-06-14",
    dateLabel: "Jun 14, 2026",
    title: "Pair once. Commit from disk.",
    teaser: "Esi desk watches your folder — one commit updates Chronicle on the web.",
    whatItIs:
      "Your project lives on disk where you already work. Esi desk pairs that folder once; every commit becomes a moment on your timeline. No export dance, no duplicate files.",
    howToUse: [
      "Download Esi desk and sign in with the same account as the web.",
      "Pair a project folder — pick the vault root on disk.",
      "Save in Rhino, AutoCAD, Illustrator, or any tracked file.",
      "Write a commit message in Esi desk and hit Commit & sync.",
      "Open Chronicle on the web — the new version is already there.",
    ],
  },
  {
    slug: "scrub-the-chronicle",
    era: "II.I",
    date: "2026-06-01",
    dateLabel: "Jun 1, 2026",
    title: "Scrub the Chronicle.",
    teaser: "Drag the spindle. Jump to any save — v01 through v12 and beyond.",
    whatItIs:
      "The Chronicle is your project's time machine. Every save sits on one line. Scrub backward to any checkpoint; geometry, materials, and intent stay intact.",
    howToUse: [
      "Open a vault on the web or from Esi desk.",
      "Find the timeline spindle at the top of Chronicle.",
      "Drag left to rewind — watch versions light up as you pass them.",
      "Release on any node to land on that moment.",
      "Compare two nodes side by side before you restore or branch.",
    ],
  },
  {
    slug: "inherit-rejoin-fork",
    era: "Guide",
    date: "2026-05-20",
    dateLabel: "May 20, 2026",
    title: "Inherit, Rejoin, Fork.",
    teaser: "Three branch types: carry the parent line, peel and return, or build on a licensed design.",
    whatItIs:
      "Inherit carries the parent forward on the same line. Rejoin lets you peel off, work solo, then merge back to the trunk. Fork starts from someone else's published design. Your build stays protected and cited.",
    howToUse: [
      "Inherit: branch from any save; the child keeps everything on the parent line.",
      "Rejoin: open a side branch, work without a live tie, merge back when ready.",
      "Fork: open a published project on Esi, fork with license, build on top.",
      "Flip through the three chapters on the landing to see each branch on the line.",
    ],
  },
  {
    slug: "save-every-version",
    era: "Now",
    date: "2026-05-12",
    dateLabel: "May 12, 2026",
    title: "Every version, saved.",
    teaser: "Each commit lands on the rail. Jump back to any checkpoint on the same 2D line.",
    whatItIs:
      "Nothing you make disappears. Every commit is a bookmark on one timeline — scrub backward through v01 to v12 without losing direction.",
    howToUse: [
      "Work normally in your CAD tool — Esi tracks the paired folder.",
      "Commit when you reach a moment worth remembering.",
      "Use the version rail at the bottom of Chronicle to see every save.",
      "Click any version pill to jump — the profile stays flat 2D until you choose to compare.",
    ],
  },
] as const;

export function getChangelogEntry(slug: string): ChangelogEntry | undefined {
  return ESI_CHANGELOG.find((item) => item.slug === slug);
}

export function getChangelogSlugs(): string[] {
  return ESI_CHANGELOG.map((item) => item.slug);
}
