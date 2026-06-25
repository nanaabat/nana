/**
 * Time travel through thoughts — team notes & community.
 * Landing cards + /time-travel pages read from here.
 */

export type TeamThoughtItem = {
  slug: string;
  /** Version pill or "Community" */
  tag: string;
  date: string;
  dateLabel: string;
  title: string;
  teaser: string;
  /** First-person team thoughts — what we're building and why */
  thoughts: readonly string[];
  /** Active workstreams (optional bullets) */
  building?: readonly string[];
  /** Community invite line */
  community?: string;
};

export const TEAM_THOUGHTS: readonly TeamThoughtItem[] = [
  {
    slug: "disk-meets-web",
    tag: "II.I",
    date: "2026-06-14",
    dateLabel: "Jun 14, 2026",
    title: "On disk, on the web — pair once, sync forever",
    teaser: "Why we stopped asking studios to export twice.",
    thoughts: [
      "Design files already live on disk — in Rhino, AutoCAD, Illustrator. The web shouldn't be a second home you have to maintain by hand.",
      "We're building Esi desk so pairing a folder is the only setup step. After that, every commit is a moment on Chronicle. Disk stays canonical; the web stays current.",
      "Studios told us the friction wasn't the timeline — it was getting work into the timeline without breaking flow. That's what II.I is about.",
    ],
    building: [
      "Faster pair flow for large vaults",
      "Clearer sync status when you're offline",
      "Commit messages that travel with the file",
    ],
    community:
      "If you pair a real project this month, we want to hear what still feels heavy — reply on beta or email the team.",
  },
  {
    slug: "scrub-forty-versions",
    tag: "II.I",
    date: "2026-06-01",
    dateLabel: "Jun 1, 2026",
    title: "Scrub forty versions in one scroll",
    teaser: "The spindle should feel like rewinding film, not opening forty files.",
    thoughts: [
      "Version history only matters if you can move through it fast. Clicking v01, v02, v03… is archaeology. Scrubbing is time travel.",
      "We're tuning the Chronicle spindle so dense timelines stay readable — forty versions on one line, one gesture to land anywhere.",
      "The goal isn't more saves. It's confidence that any save is one scrub away.",
    ],
    building: [
      "Smoother spindle physics on long rails",
      "Hover previews without leaving the timeline",
      "Keyboard scrub for power users",
    ],
    community: "Try scrubbing a vault with 20+ versions and tell us where it still stutters.",
  },
  {
    slug: "memory-travels-with-file",
    tag: "II.O",
    date: "2026-05-12",
    dateLabel: "May 12, 2026",
    title: "Memory that travels with the file",
    teaser: "Intent, materials, and lineage — not just geometry.",
    thoughts: [
      "A .3dm file carries geometry. It rarely carries why you made a change, who branched from whom, or what license applies.",
      "Esi attaches memory to the timeline — commits, branches, citations — so the file and its story stay together from studio to screen.",
      "II.O is about making that memory portable: open a vault years later and still read the line, not just the mesh.",
    ],
    building: [
      "Richer commit metadata on disk",
      "Fork citations that survive export",
      "Compare view that shows intent, not only diff",
    ],
  },
  {
    slug: "building-in-public",
    tag: "Community",
    date: "2026-04-20",
    dateLabel: "Apr 20, 2026",
    title: "What the team is building next",
    teaser: "Lineage polish, reunion merges, and studios in the beta.",
    thoughts: [
      "We're a small team building in public with studios who pair real projects — not slide decks.",
      "Next on the line: sharper lineage inheritance, reunion merges that don't lose side work, and Chronicle performance on very large vaults.",
      "If you're shaping physical-digital work and want a time machine for design files, we'd rather build with you than at you.",
    ],
    building: [
      "Lineage inheritance edge cases",
      "Reunion merge UX",
      "Beta cohort for spring studios",
    ],
    community:
      "Join the beta — we read every note and ship against real project pain, not hypothetical features.",
  },
] as const;

export function getTeamThought(slug: string): TeamThoughtItem | undefined {
  return TEAM_THOUGHTS.find((item) => item.slug === slug);
}

export function getTeamThoughtSlugs(): string[] {
  return TEAM_THOUGHTS.map((item) => item.slug);
}
