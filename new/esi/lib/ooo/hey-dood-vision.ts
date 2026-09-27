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

export type HeyDoodVisionLesson = {
  heard: true;
  reason: "vision";
  host: "rhino" | "illustrator";
  id: "vision";
  speak: string;
  steps: string[];
  mark: HeyDoodVisionMark | null;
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
    mark,
    executes_geometry: false,
  };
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
};

const CONTEXT_TEXT_MAX = 120;

export function parseHeyDoodWorkContext(raw: unknown): HeyDoodWorkContext | null {
  const record = asRecord(raw);
  if (!record) return null;
  const text = (value: unknown): string | undefined => {
    const s = String(value ?? "").replace(/\s+/g, " ").trim().slice(0, CONTEXT_TEXT_MAX);
    return s || undefined;
  };
  const count = (value: unknown): number | undefined => {
    const n = Number(value);
    return Number.isFinite(n) && n >= 0 ? Math.min(Math.floor(n), 100000) : undefined;
  };
  const recent: string[] = [];
  if (Array.isArray(record.recent_moments)) {
    for (const item of record.recent_moments) {
      if (recent.length >= 5) break;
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
  if (context.recent_moments?.length) lines.push(`- Recent moments: ${context.recent_moments.join("; ")}`);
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
    "Look at the screen image when one is attached.",
    ...(corpusHint ? [corpusHint] : []),
    ...heyDoodContextLines(context),
    "Explain the next clicks in that app. Point at the control with nx and ny from 0 to 1, origin top-left.",
    "If they are sketching (lines, curves, pen, pencil, control points, silhouette): teach the tool you see or the standard one for that host. Rhino: Line, Polyline, InterpCrv, EditControlPoints. Illustrator: Pen, Pencil, Line Segment, Direct Selection for handles. Fewer points make cleaner physical forms. Mention Seal only as naming a good sketch moment, never as geometry edit.",
    "Do not claim you edited the file. Do not tell them to run Seal as a way to change geometry. Seal never lands.",
    "Reply with JSON only:",
    '{"speak":"short spoken line","steps":["step"],"mark":{"kind":"arrow","nx":0.5,"ny":0.5,"label":"name"},"executes_geometry":false}',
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
