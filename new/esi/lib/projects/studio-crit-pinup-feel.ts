/**
 * Real-life design studio feel for Crit (review) and Pinup (wall after Fold).
 * Line = working talk while looking.
 */

export const STUDIO_CRIT_FEEL_COPY =
  "Crit is the review: stand at the wall, mark the look, talk on Thread Line. Same energy as a desk crit, not a ticket queue.";

export const STUDIO_PINUP_FEEL_COPY =
  "Pinup is the wall after Fold: boards that made main, grouped by sheet. Walk the room, then Pull the tip.";

export const STUDIO_LINE_FEEL_COPY =
  "Line stays open while you Crit and Pinup. Vault Line for the room. Direct Line for one person.";

export type CritMark = {
  id: string;
  from_human: string;
  on_session: string;
  sheet_key: string;
  body: string;
  kind: "trace" | "note";
};

export type PinupBoardCard = {
  sheet_key: string;
  title: string;
  folded_by: string;
  pull_hint: string;
};

export type LineMessage = {
  id: string;
  from_human: string;
  body: string;
  at: string;
  kind: "vault" | "direct" | "thread";
  to_human?: string;
  session_title?: string;
};

/** Live Crit marks during Chinatown review (open sessions only). */
export const STUDIO_CRIT_MARKS: CritMark[] = [
  {
    id: "c1",
    from_human: "C",
    on_session: "Structure grid",
    sheet_key: "structure.3dm",
    body: "Grid fights the canopy setback on main. Soften south bay.",
    kind: "trace",
  },
  {
    id: "c2",
    from_human: "A",
    on_session: "Runway look for jury night",
    sheet_key: "runway-look.ai",
    body: "Look length crops wrong on the jury board. Raise hem line.",
    kind: "note",
  },
  {
    id: "c3",
    from_human: "D",
    on_session: "Runway look for jury night",
    sheet_key: "runway-look.ai",
    body: "Colorway needs night-market red next to massing still.",
    kind: "trace",
  },
  {
    id: "c4",
    from_human: "E",
    on_session: "Spec pack",
    sheet_key: "specs.pdf",
    body: "Fire egress note on PDF page 2 matches structure Seal.",
    kind: "note",
  },
];

/** Pinup wall after Fold (Folded only). */
export const STUDIO_PINUP_BOARD: PinupBoardCard[] = [
  {
    sheet_key: "chinatown-massing.3dm",
    title: "Chinatown canopy entry",
    folded_by: "A",
    pull_hint: "Pull chinatown-massing.3dm · main tip Canopy",
  },
];

/** Working Line during the same studio day. */
export const STUDIO_LINE_TRANSCRIPT: LineMessage[] = [
  {
    id: "l1",
    from_human: "A",
    body: "Crit in 10. Bring structure + runway to the wall.",
    at: "Day 3 · 13:50",
    kind: "vault",
  },
  {
    id: "l2",
    from_human: "B",
    body: "Canopy is on Pinup. I am watching Crit on structure.",
    at: "Day 3 · 13:52",
    kind: "vault",
  },
  {
    id: "l3",
    from_human: "C",
    to_human: "D",
    body: "Can you Trace the hem on my runway OH?",
    at: "Day 3 · 14:05",
    kind: "direct",
  },
  {
    id: "l4",
    from_human: "E",
    body: "Host Zip still red on Format. Holding Fold.",
    at: "Day 3 · 14:12",
    kind: "thread",
    session_title: "Structure grid",
  },
  {
    id: "l5",
    from_human: "F",
    body: "Specs PDF pages scrub clean on Chronicle. Ready when A Folds.",
    at: "Day 3 · 14:18",
    kind: "vault",
  },
];

export function simulateStudioLineSend(
  transcript: LineMessage[],
  next: Omit<LineMessage, "id">
): LineMessage[] {
  const id = `l${transcript.length + 1}`;
  return [...transcript, { ...next, id }];
}

export function critMarksForOpenSessions(openTitles: string[]): CritMark[] {
  const set = new Set(openTitles);
  return STUDIO_CRIT_MARKS.filter((m) => set.has(m.on_session));
}

export function assertStudioFeelReady(): { ok: boolean; problems: string[] } {
  const problems: string[] = [];
  if (!STUDIO_CRIT_MARKS.length) problems.push("Crit marks missing.");
  if (!STUDIO_PINUP_BOARD.length) problems.push("Pinup board empty.");
  if (STUDIO_LINE_TRANSCRIPT.filter((m) => m.kind === "vault").length < 2) {
    problems.push("Vault Line needs working room talk.");
  }
  if (!STUDIO_LINE_TRANSCRIPT.some((m) => m.kind === "direct")) {
    problems.push("Direct Line missing.");
  }
  if (!STUDIO_LINE_TRANSCRIPT.some((m) => m.kind === "thread")) {
    problems.push("Thread Line missing.");
  }
  if (!STUDIO_CRIT_FEEL_COPY.toLowerCase().includes("crit")) problems.push("Crit feel copy weak.");
  if (!STUDIO_PINUP_FEEL_COPY.toLowerCase().includes("wall")) problems.push("Pinup feel copy weak.");
  return { ok: problems.length === 0, problems };
}
