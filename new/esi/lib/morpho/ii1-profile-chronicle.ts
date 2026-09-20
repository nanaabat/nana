/** GitHub-style chronicle data for II.I profiles (demo). */

export type Ii1PinnedProject = {
  id: string;
  name: string;
  description: string;
  kind: string;
  accent: string;
  meta: string;
  href?: string;
  visibility?: "private" | "unlisted" | "public";
  isFork?: boolean;
  forkHostTool?: string | null;
  openExactReady?: boolean;
  /** Vault viewcard still or video URL. */
  cover_preview_url?: string | null;
  cover_media_kind?: "image" | "video" | null;
  /** Mine Vault bento: views + social counts. */
  views?: number;
  likes?: number;
  comments?: number;
  forks?: number;
  saves?: number;
};

export type Ii1ChronicleActivity =
  | {
      id: string;
      kind: "commits";
      summary: string;
      detail: string;
      bar: number;
    }
  | {
      id: string;
      kind: "publish";
      summary: string;
      title: string;
      body: string;
      delta: string;
    }
  | {
      id: string;
      kind: "aggregate";
      summary: string;
      badges: string[];
    };

export type Ii1ChronicleYear = {
  year: number;
  contributions: number;
  /** 53 weeks × 7 days, values 0–4 */
  heatmap: number[][];
  activityMonth: string;
  activity: Ii1ChronicleActivity[];
};

function seededLevel(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  const f = x - Math.floor(x);
  if (f < 0.55) return 0;
  if (f < 0.72) return 1;
  if (f < 0.86) return 2;
  if (f < 0.95) return 3;
  return 4;
}

/** Deterministic heatmap for SSR stability */
function buildHeatmapStable(year: number, density: number): number[][] {
  const weeks: number[][] = [];
  for (let w = 0; w < 53; w++) {
    const days: number[] = [];
    for (let d = 0; d < 7; d++) {
      days.push(seededLevel(year * 997 + w * 13 + d * 17 + density));
    }
    weeks.push(days);
  }
  return weeks;
}

export const II1_PINNED_PROJECTS: Ii1PinnedProject[] = [
  {
    id: "pin-fda",
    name: "march-fda-portfolio",
    description: "MArch I FDA book: flip spreads, scrub process seals",
    kind: "Portfolio",
    accent: "#f5f5f5",
    meta: "40 pages",
  },
  {
    id: "pin-pavilion",
    name: "isolation-pavilion",
    description: "Brutal form · silent material · built to observe",
    kind: "Architecture",
    accent: "#f5f5f5",
    meta: "5 seals",
  },
  {
    id: "pin-atelier",
    name: "atelier-morphline",
    description: "Couture merge: dresses × shoes on one line",
    kind: "Fashion",
    accent: "#f5f5f5",
    meta: "4 seals",
  },
  {
    id: "pin-game",
    name: "neo-world-scrub",
    description: "Rewind v40 → v80 while keeping the line readable",
    kind: "Game",
    accent: "#f5f5f5",
    meta: "scrub",
  },
  {
    id: "pin-chapters",
    name: "timorph-chapters",
    description: "Fork · inherit · rejoin story format",
    kind: "Story",
    accent: "#f5f5f5",
    meta: "3 chapters",
  },
  {
    id: "pin-process",
    name: "public-process",
    description: "II.I process board: horizontal time, vertical BTS",
    kind: "Process",
    accent: "#f5f5f5",
    meta: "12 process",
  },
];

export const II1_CHRONICLE_YEARS: Ii1ChronicleYear[] = [
  {
    year: 2026,
    contributions: 382,
    heatmap: buildHeatmapStable(2026, 3),
    activityMonth: "July 2026",
    activity: [
      {
        id: "a1",
        kind: "commits",
        summary: "Published 47 process seals across 4 projects",
        detail: "nanaabat / march-fda-portfolio",
        bar: 88,
      },
      {
        id: "a2",
        kind: "publish",
        summary: "Uploaded portfolio PDF · book flip live",
        title: "Turkson · MArch I FDA Portfolio",
        body: "Spread view with scrub: click a page or drag to flip the book on II.I.",
        delta: "+40 pages",
      },
      {
        id: "a3",
        kind: "aggregate",
        summary: "Opened 12 other process lines in 1 studio",
        badges: ["11 complete", "1 in progress"],
      },
    ],
  },
  {
    year: 2025,
    contributions: 214,
    heatmap: buildHeatmapStable(2025, 2),
    activityMonth: "Throughout 2025",
    activity: [
      {
        id: "b1",
        kind: "commits",
        summary: "Sketched 28 early seals",
        detail: "studio / isolation-pavilion",
        bar: 62,
      },
      {
        id: "b2",
        kind: "publish",
        summary: "First public process post",
        title: "Isolation as a form",
        body: "Silence as material. Built to observe. Made to endure.",
        delta: "+5 seals",
      },
    ],
  },
  {
    year: 2024,
    contributions: 96,
    heatmap: buildHeatmapStable(2024, 1),
    activityMonth: "Throughout 2024",
    activity: [
      {
        id: "c1",
        kind: "commits",
        summary: "Archived 12 studio boards",
        detail: "archive / fda-prep",
        bar: 40,
      },
    ],
  },
  {
    year: 2023,
    contributions: 41,
    heatmap: buildHeatmapStable(2023, 0),
    activityMonth: "Throughout 2023",
    activity: [
      {
        id: "d1",
        kind: "aggregate",
        summary: "Started process journal",
        badges: ["sketch", "site"],
      },
    ],
  },
  {
    year: 2022,
    contributions: 18,
    heatmap: buildHeatmapStable(2022, 0),
    activityMonth: "Throughout 2022",
    activity: [
      {
        id: "e1",
        kind: "commits",
        summary: "Early site studies",
        detail: "notebook / site",
        bar: 22,
      },
    ],
  },
  {
    year: 2021,
    contributions: 7,
    heatmap: buildHeatmapStable(2021, 0),
    activityMonth: "Throughout 2021",
    activity: [
      {
        id: "f1",
        kind: "aggregate",
        summary: "First folio pages",
        badges: ["draft"],
      },
    ],
  },
];
