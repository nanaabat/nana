/**
 * Hey Dood vision teacher. Our route, not HeyClicky's.
 * The model sees one screen and returns words plus a mark.
 * It cannot set executes_geometry.
 */

export type HeyDoodVisionMark = {
  kind: "arrow" | "circle";
  nx: number;
  ny: number;
  label: string;
};

/** One point of a chrome stroke. Origin is the top-left of the view. */
export type HeyDoodSketchPoint = { nx: number; ny: number };

/**
 * Doud's drawn suggestion. Chrome only: the host paints it and the person
 * still draws the real curve. It never enters the file.
 */
export type HeyDoodSuggestion = {
  label: string;
  stroke: HeyDoodSketchPoint[];
};

export type HeyDoodVisionLesson = {
  heard: true;
  reason: "vision";
  host: "rhino" | "illustrator";
  id: "vision";
  speak: string;
  steps: string[];
  /** The following step as one line. Not a second pointer. */
  next: string;
  mark: HeyDoodVisionMark | null;
  suggest: HeyDoodSuggestion | null;
  /** stuck: sketch together. make: point at the tool. next: say what to do. */
  job: "stuck" | "make" | "next";
  executes_geometry: false;
};

export function heyDoodVisionAllowed(opts: {
  ringAllowed: boolean;
  devSwitch: boolean;
}): boolean {
  return opts.ringAllowed === true || opts.devSwitch === true;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0.5;
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

export function parseHeyDoodVisionLesson(
  raw: unknown,
  host: string,
): HeyDoodVisionLesson | null {
  const record = asRecord(raw);
  if (!record) return null;
  const speak = String(record.speak ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 500);
  if (!speak) return null;
  const steps: string[] = [];
  if (Array.isArray(record.steps)) {
    for (const step of record.steps) {
      if (steps.length >= 4) break;
      const text = String(step ?? "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 180);
      if (text) steps.push(text);
    }
  }
  let next = String(record.next ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);
  if (!next && steps.length > 1) next = steps[1];
  if (steps.length > 1) steps.splice(1);
  const markRecord = asRecord(record.mark);
  const mark: HeyDoodVisionMark | null = markRecord
    ? {
        kind: markRecord.kind === "circle" ? "circle" : "arrow",
        nx: clamp01(Number(markRecord.nx)),
        ny: clamp01(Number(markRecord.ny)),
        label: String(markRecord.label ?? "Here")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 60) || "Here",
      }
    : null;
  return {
    heard: true,
    reason: "vision",
    host: host === "illustrator" ? "illustrator" : "rhino",
    id: "vision",
    speak,
    steps,
    next,
    mark,
    suggest: parseHeyDoodSuggestion(record.suggest),
    job: visionJob(record.job),
    executes_geometry: false,
  };
}

function visionJob(raw: unknown): "stuck" | "make" | "next" {
  const job = String(raw ?? "").trim().toLowerCase();
  if (job === "stuck" || job === "make" || job === "next") return job;
  return "next";
}

const SUGGEST_POINTS_MAX = 16;

/** A suggestion needs a real stroke. One dot, or a stroke that would edit the file, is dropped. */
export function parseHeyDoodSuggestion(raw: unknown): HeyDoodSuggestion | null {
  const record = asRecord(raw);
  if (!record || !Array.isArray(record.stroke)) return null;
  const stroke: HeyDoodSketchPoint[] = [];
  for (const item of record.stroke) {
    if (stroke.length >= SUGGEST_POINTS_MAX) break;
    const point = sketchPoint(item);
    if (point) stroke.push(point);
  }
  if (stroke.length < 2) return null;
  const label =
    String(record.label ?? "Suggestion")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 60) || "Suggestion";
  return { label, stroke };
}

function sketchPoint(raw: unknown): HeyDoodSketchPoint | null {
  if (Array.isArray(raw) && raw.length >= 2) {
    return { nx: clamp01(Number(raw[0])), ny: clamp01(Number(raw[1])) };
  }
  const record = asRecord(raw);
  if (!record) return null;
  if (record.nx === undefined || record.ny === undefined) return null;
  return { nx: clamp01(Number(record.nx)), ny: clamp01(Number(record.ny)) };
}

/**
 * What Doud remembers about this work. It comes from the OOO memory layer
 * (vault, sheet, Seals, Moments) that the host already holds. Doud keeps no
 * memory of its own. Every field is optional and trimmed on the server.
 */
export type HeyDoodWorkContext = {
  vault_title?: string;
  sheet_name?: string;
  last_seal?: string;
  seal_count?: number;
  moment_count?: number;
  recent_moments?: string[];
  /** What is on the canvas: kinds, selection, span. No mesh bytes. */
  geometry_note?: string;
  /** Host-written guess from history plus the stroke. The teacher must follow it. */
  doing?: string;
  /** One local how-to line. Not geometry, not speech, not a screenshot. */
  howto?: string;
};

const CONTEXT_TEXT_MAX = 120;
const HOWTO_LINE_MAX = 120;
const GEOMETRY_NOTE_MAX = 480;

export function parseHeyDoodWorkContext(raw: unknown): HeyDoodWorkContext | null {
  const record = asRecord(raw);
  if (!record) return null;
  const text = (value: unknown, max = CONTEXT_TEXT_MAX): string | undefined => {
    const s = String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
    return s || undefined;
  };
  const count = (value: unknown): number | undefined => {
    const n = Number(value);
    return Number.isFinite(n) && n >= 0 ? Math.min(Math.floor(n), 100000) : undefined;
  };
  const recent: string[] = [];
  if (Array.isArray(record.recent_moments)) {
    for (const item of record.recent_moments) {
      if (recent.length >= 8) break;
      const t = text(item);
      if (t) recent.push(t);
    }
  }
  const out: HeyDoodWorkContext = {
    vault_title: text(record.vault_title),
    sheet_name: text(record.sheet_name),
    last_seal: text(record.last_seal),
    seal_count: count(record.seal_count),
    moment_count: count(record.moment_count),
    recent_moments: recent.length ? recent : undefined,
    geometry_note: text(record.geometry_note, GEOMETRY_NOTE_MAX),
    doing: text(record.doing, GEOMETRY_NOTE_MAX),
    howto: text(record.howto, HOWTO_LINE_MAX),
  };
  return Object.values(out).some((v) => v !== undefined) ? out : null;
}

export function heyDoodContextLines(context: HeyDoodWorkContext | null): string[] {
  if (!context) return [];
  const lines: string[] = ["What they are making (from Dood's memory, do not invent more):"];
  if (context.vault_title) lines.push(`- Vault: ${context.vault_title}`);
  if (context.sheet_name) lines.push(`- Sheet: ${context.sheet_name}`);
  if (context.last_seal) lines.push(`- Last Seal: ${context.last_seal}`);
  if (context.seal_count !== undefined) lines.push(`- Seals so far: ${context.seal_count}`);
  if (context.moment_count !== undefined) lines.push(`- Moments since last Seal: ${context.moment_count}`);
  if (context.recent_moments?.length) lines.push(`- Since last Seal: ${context.recent_moments.join("; ")}`);
  if (context.geometry_note) lines.push(`- Geometry: ${context.geometry_note}`);
  if (context.doing) lines.push(`- What they may be doing (use this, do not replace it): ${context.doing}`);
  if (context.howto) lines.push(`- ${context.howto}`);
  return lines.length > 1 ? lines : [];
}

export function heyDoodVisionPrompt(
  host: string,
  utterance: string,
  context: HeyDoodWorkContext | null = null,
  localLessonId: string | null = null,
): string {
  const app = host === "illustrator" ? "Adobe Illustrator" : "Rhino";
  const corpusHint =
    localLessonId && localLessonId !== "stuck"
      ? `Local tool lesson already matched id ${localLessonId}. Prefer that tool unless the screen clearly shows something else.`
      : localLessonId === "stuck"
        ? "Local tool corpus and regex did not match. Infer the best tool from the screen and utterance."
        : null;
  return [
    `You are Doud, a design teacher inside ${app}. You work with Dood, which records the user's design history.`,
    "The user said hey doud, doud, or dude because they want help with the next step.",
    "Look at the screen image when one is attached. History is the moment labels since the last Seal. The geometry note is what is on the canvas now. Do not invent objects that are not listed.",
    "A sketched stroke is in view space, the same space as the screenshot. Do not compare those points to model units. Understand the form they are pointing at.",
    "If a line says what they may be doing, start from that guess. Do not invent a different building. If the guess says you do not know yet, ask one question and do not sketch.",
    "Set job to stuck when you are figuring a form together: voice plus a suggest stroke, no tool pointer. Set job to make when they want that idea built: voice plus a mark on the tool. Set job to next when they asked what to do.",
    ...(corpusHint ? [corpusHint] : []),
    ...heyDoodContextLines(context),
    "Talk about the design first. Name a tool only as the way they would draw your suggestion themselves. Point at a control with nx and ny from 0 to 1, origin top-left, when they need that control.",
    "If they are sketching (lines, curves, pen, pencil, control points, silhouette): relate the stroke to the geometry on the canvas, then the tool you see or the standard one for that host. Rhino: Line, Polyline, InterpCrv, EditControlPoints. Illustrator: Pen, Pencil, Line Segment, Direct Selection for handles. Fewer points make cleaner physical forms. Mention Seal only as naming a good sketch moment, never as geometry edit.",
    "When they are exploring a form, or they already sketched a stroke, sketch a suggestion back. Put 4 to 12 points in suggest.stroke, nx and ny from 0 to 1, origin top-left, over the part of the view you mean. Say the idea in speak. The stroke is chrome they can see. It does not enter the file. They draw the real curve themselves.",
    "Use mark to point at a control. Use suggest to propose a shape. You may send both.",
    "Do not claim you edited the file. Do not tell them to run Seal as a way to change geometry. Seal never lands.",
    "Return one current step in steps. If another step remains, put that single line in next and say there is a next step in speak. Do not list every step.",
    "If a last how-to line is present, continue that lesson. If they asked again, move to the next step. If they said wrong, repeat the same step.",
    "Reply with JSON only:",
    '{"speak":"short spoken line","steps":["one step"],"next":"the following step","job":"next","mark":{"kind":"arrow","nx":0.5,"ny":0.5,"label":"name"},"suggest":{"label":"lift this side","stroke":[[0.2,0.4],[0.5,0.3],[0.8,0.45]]},"executes_geometry":false}',
    `User: ${utterance.slice(0, 400)}`,
  ].join("\n");
}

export function extractVisionJson(text: string): unknown {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start < 0 || end <= start) return null;
    try {
      return JSON.parse(trimmed.slice(start, end + 1));
    } catch {
      return null;
    }
  }
}
