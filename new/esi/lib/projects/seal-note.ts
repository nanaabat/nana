/** Seal note: one line what changed. Never empty / FINAL.3dm. */

const BANNED = [
  /^\s*final\s*$/i,
  /^final[_v]\d*$/i,
  /^v?\d+$/i,
  /^asdf+$/i,
  /^test$/i,
];

export function isSealNoteAcceptable(raw: string | null | undefined): boolean {
  const note = String(raw || "").trim();
  if (note.length < 3) return false;
  if (note.length > 200) return false;
  return !BANNED.some((re) => re.test(note));
}

export function assertSealNoteRequired(raw: string | null | undefined): {
  ok: boolean;
  note: string;
  message?: string;
} {
  const note = String(raw || "").trim();
  if (!isSealNoteAcceptable(note)) {
    return {
      ok: false,
      note: "",
      message: "Seal note required: one short line what changed (not FINAL or blank).",
    };
  }
  return { ok: true, note };
}

export function sealNoteFromFrameFields(input: {
  sealNote?: string | null;
  intent?: string | null;
  label?: string | null;
}): string | null {
  const a = String(input.sealNote || "").trim();
  if (a) return a;
  const b = String(input.intent || "").trim();
  if (b) return b;
  const c = String(input.label || "").trim();
  if (c && isSealNoteAcceptable(c)) return c;
  return null;
}
