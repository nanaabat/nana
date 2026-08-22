/**
 * Chinatown competition Chronicle as Time Machine pages.
 * Scrub like pages: Rhino create sheet → commands → Seal → other craft sheets (PDF…).
 */

export type ChroniclePageKind = "rhino_create" | "rhino_command" | "seal" | "draw" | "layout" | "pdf" | "fold";

export type StudioChroniclePage = {
  id: string;
  index: number;
  kind: ChroniclePageKind;
  sheet_key: string;
  lane_key: string;
  human: string;
  craft: string;
  title: string;
  when: string;
  /** Short look label for the display viewport. */
  look: string;
  on_main: boolean;
};

/** Ordered Time Machine reel for human tests + local preview. */
export const CHINATOWN_CHRONICLE_PAGES: StudioChroniclePage[] = [
  {
    id: "p01",
    index: 0,
    kind: "rhino_create",
    sheet_key: "chinatown-massing.3dm",
    lane_key: "studio-b",
    human: "B",
    craft: "Architect",
    title: "Create sheet in Rhino",
    when: "Day 1 · 09:12",
    look: "Empty canvas → Chinatown lot bound",
    on_main: false,
  },
  {
    id: "p02",
    index: 1,
    kind: "rhino_command",
    sheet_key: "chinatown-massing.3dm",
    lane_key: "studio-b",
    human: "B",
    craft: "Architect",
    title: "Extrude street edge",
    when: "Day 1 · 11:40",
    look: "Mass along Grant Ave",
    on_main: false,
  },
  {
    id: "p03",
    index: 2,
    kind: "seal",
    sheet_key: "chinatown-massing.3dm",
    lane_key: "studio-b",
    human: "B",
    craft: "Architect",
    title: "Seal · Canopy",
    when: "Day 1 · 16:05",
    look: "Named Seal viewport",
    on_main: false,
  },
  {
    id: "p04",
    index: 3,
    kind: "fold",
    sheet_key: "chinatown-massing.3dm",
    lane_key: "main",
    human: "A",
    craft: "Lead",
    title: "Fold Canopy to main",
    when: "Day 2 · 10:20",
    look: "Competition tip on main",
    on_main: true,
  },
  {
    id: "p05",
    index: 4,
    kind: "draw",
    sheet_key: "runway-look.ai",
    lane_key: "studio-c",
    human: "C",
    craft: "Fashion",
    title: "Fashion look page",
    when: "Day 2 · 14:00",
    look: "Illustrator still · jury night",
    on_main: false,
  },
  {
    id: "p06",
    index: 5,
    kind: "layout",
    sheet_key: "lookbook.indd",
    lane_key: "studio-d",
    human: "D",
    craft: "Fashion",
    title: "Lookbook board page",
    when: "Day 2 · 15:30",
    look: "InDesign spread",
    on_main: false,
  },
  {
    id: "p07",
    index: 6,
    kind: "rhino_create",
    sheet_key: "structure.3dm",
    lane_key: "studio-e",
    human: "E",
    craft: "Engineer",
    title: "Create structure sheet in Rhino",
    when: "Day 3 · 09:00",
    look: "Grid start",
    on_main: false,
  },
  {
    id: "p08",
    index: 7,
    kind: "seal",
    sheet_key: "structure.3dm",
    lane_key: "studio-e",
    human: "E",
    craft: "Engineer",
    title: "Seal · Grid",
    when: "Day 3 · 12:15",
    look: "Structure Seal viewport",
    on_main: false,
  },
  {
    id: "p09",
    index: 8,
    kind: "pdf",
    sheet_key: "specs.pdf",
    lane_key: "studio-f",
    human: "F",
    craft: "Engineer",
    title: "Spec pack PDF page",
    when: "Day 3 · 17:40",
    look: "PDF page 1 · materials",
    on_main: false,
  },
  {
    id: "p10",
    index: 9,
    kind: "pdf",
    sheet_key: "specs.pdf",
    lane_key: "studio-f",
    human: "F",
    craft: "Engineer",
    title: "Spec pack PDF page 2",
    when: "Day 3 · 17:41",
    look: "PDF page 2 · fire egress",
    on_main: false,
  },
];

export const CHRONICLE_DISPLAY_COPY =
  "Chronicle is the Time Machine display. Scrub pages like a reel: Rhino create sheet, commands, Seals, then fashion and PDF pages.";

export function chroniclePageCount(): number {
  return CHINATOWN_CHRONICLE_PAGES.length;
}

export function scrubChronicleTo(index: number): StudioChroniclePage {
  const pages = CHINATOWN_CHRONICLE_PAGES;
  const i = Math.max(0, Math.min(pages.length - 1, Math.floor(Number(index) || 0)));
  return pages[i];
}

export function scrubChronicleRatio(ratio01: number): StudioChroniclePage {
  const pages = CHINATOWN_CHRONICLE_PAGES;
  if (pages.length <= 1) return pages[0];
  const r = Math.max(0, Math.min(1, Number(ratio01) || 0));
  return scrubChronicleTo(Math.round(r * (pages.length - 1)));
}

export function chroniclePagesForSheet(sheetKey: string): StudioChroniclePage[] {
  return CHINATOWN_CHRONICLE_PAGES.filter((p) => p.sheet_key === sheetKey);
}

export function chronicleRhinoCreatePages(): StudioChroniclePage[] {
  return CHINATOWN_CHRONICLE_PAGES.filter((p) => p.kind === "rhino_create");
}

export function chroniclePdfPages(): StudioChroniclePage[] {
  return CHINATOWN_CHRONICLE_PAGES.filter((p) => p.kind === "pdf");
}

export function assertChronicleTimeMachineReady(): { ok: boolean; problems: string[] } {
  const problems: string[] = [];
  if (CHINATOWN_CHRONICLE_PAGES.length < 8) problems.push("Need a full scrub reel (≥8 pages).");
  if (!chronicleRhinoCreatePages().length) problems.push("Missing Rhino create-sheet pages.");
  if (!chroniclePdfPages().length) problems.push("Missing PDF pages to scrub after CAD.");
  const ids = new Set(CHINATOWN_CHRONICLE_PAGES.map((p) => p.id));
  if (ids.size !== CHINATOWN_CHRONICLE_PAGES.length) problems.push("Duplicate Chronicle page ids.");
  for (let i = 0; i < CHINATOWN_CHRONICLE_PAGES.length; i++) {
    if (CHINATOWN_CHRONICLE_PAGES[i].index !== i) problems.push(`Page index drift at ${i}.`);
  }
  return { ok: problems.length === 0, problems };
}
