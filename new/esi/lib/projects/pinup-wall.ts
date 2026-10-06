/**
 * Pinup wall: drop a Moment or Seal on a craft portion, trace it, keep time.
 * Comment is optional and at most three words. Invitees read the same history.
 */

import type { StudioCraft } from "@/lib/projects/studio-craft";
import { canReadProject, type ProjectRole } from "@/lib/projects/vault-membership";

export const PINUP_TRACE_SURFACE = "pinup";
/** Stored when the mark has no words. Hidden in the wall. */
export const PINUP_SILENT_BODY = "·";

export type PinupPieceKind = "moment" | "seal";

export type PinupPoint = { x: number; y: number };

export type PinupPortion = { id: string; label: string };

export type PinupTraceMark = {
  id: string;
  createdAt: string;
  pinupId: string | null;
  sheetKey: string;
  portion: string;
  pieceKind: PinupPieceKind;
  recordId: string;
  label: string;
  comment: string;
  strokes: PinupPoint[][];
};

/**
 * Portions follow how each desk actually pins work.
 * Architect: trace over massing, street wall, height.
 * Fashion: silhouette, cloth, runway order.
 * Engineer: load path, clash, joint.
 * Docs: page and note.
 * Industrial: station, cycle time, flow.
 */
export function pinupPortions(craft: StudioCraft): PinupPortion[] {
  switch (craft) {
    case "architect":
      return [
        { id: "mass", label: "Mass" },
        { id: "street", label: "Street" },
        { id: "height", label: "Height" },
      ];
    case "fashion":
      return [
        { id: "form", label: "Form" },
        { id: "cloth", label: "Cloth" },
        { id: "order", label: "Order" },
      ];
    case "engineer_cad":
      return [
        { id: "load", label: "Load" },
        { id: "clash", label: "Clash" },
        { id: "joint", label: "Joint" },
      ];
    case "engineer_docs":
      return [
        { id: "page", label: "Page" },
        { id: "note", label: "Note" },
      ];
    case "industrial":
      return [
        { id: "station", label: "Station" },
        { id: "cycle", label: "Cycle" },
        { id: "flow", label: "Flow" },
      ];
    default:
      return [
        { id: "look", label: "Look" },
        { id: "mark", label: "Mark" },
      ];
  }
}

/** At most three words. Empty stays empty. */
export function clampPinupWords(raw: string | null | undefined): string {
  const words = String(raw || "")
    .trim()
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean)
    .slice(0, 3);
  return words.join(" ");
}

export function pinupTraceBody(comment: string | null | undefined): string {
  return clampPinupWords(comment) || PINUP_SILENT_BODY;
}

export function pinupCommentVisible(comment: string | null | undefined): string {
  const words = clampPinupWords(comment);
  if (!words || words === PINUP_SILENT_BODY) return "";
  return words;
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

export function normalizePinupStrokes(raw: unknown): PinupPoint[][] {
  if (!Array.isArray(raw)) return [];
  const strokes: PinupPoint[][] = [];
  for (const stroke of raw.slice(0, 48)) {
    if (!Array.isArray(stroke)) continue;
    const pts: PinupPoint[] = [];
    for (const p of stroke.slice(0, 240)) {
      if (!p || typeof p !== "object") continue;
      const x = clamp01(Number((p as { x?: unknown }).x));
      const y = clamp01(Number((p as { y?: unknown }).y));
      pts.push({ x, y });
    }
    if (pts.length > 0) strokes.push(pts);
  }
  return strokes;
}

export function pinupTraceOverlay(input: {
  pinupId?: string | null;
  sheetKey: string;
  portion: string;
  pieceKind: PinupPieceKind;
  recordId: string;
  label: string;
  comment?: string | null;
  strokes?: PinupPoint[][];
}): Record<string, unknown> {
  const comment = clampPinupWords(input.comment);
  return {
    surface: PINUP_TRACE_SURFACE,
    pinup_id: String(input.pinupId || "").trim() || null,
    sheet_key: String(input.sheetKey || "").trim() || "wall",
    portion: String(input.portion || "").trim(),
    piece_kind: input.pieceKind === "seal" ? "seal" : "moment",
    record_id: String(input.recordId || "").trim(),
    label: clampPinupWords(input.label) || (input.pieceKind === "seal" ? "Seal" : "Moment"),
    comment,
    strokes: normalizePinupStrokes(input.strokes),
  };
}

export function parsePinupTrace(row: {
  id: string;
  createdAt?: string;
  created_at?: string;
  overlay?: Record<string, unknown> | null;
  body?: string;
}): PinupTraceMark | null {
  const overlay = row.overlay && typeof row.overlay === "object" ? row.overlay : {};
  if (String(overlay.surface || "") !== PINUP_TRACE_SURFACE) return null;
  const recordId = String(overlay.record_id || "").trim();
  const portion = String(overlay.portion || "").trim();
  if (!recordId || !portion) return null;
  const fromOverlay = pinupCommentVisible(String(overlay.comment || ""));
  const fromBody = pinupCommentVisible(String(row.body || ""));
  return {
    id: String(row.id),
    createdAt: String(row.createdAt || row.created_at || ""),
    pinupId: overlay.pinup_id ? String(overlay.pinup_id) : null,
    sheetKey: String(overlay.sheet_key || "wall"),
    portion,
    pieceKind: overlay.piece_kind === "seal" ? "seal" : "moment",
    recordId,
    label: clampPinupWords(String(overlay.label || "")) || "Moment",
    comment: fromOverlay || fromBody,
    strokes: normalizePinupStrokes(overlay.strokes),
  };
}

/** Oldest first: the walk an invitee takes through the wall. */
export function pinupHistory(marks: PinupTraceMark[]): PinupTraceMark[] {
  return [...marks].sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
}

export function pinupMarksForSheet(marks: PinupTraceMark[], sheetKey: string): PinupTraceMark[] {
  const key = String(sheetKey || "").trim();
  return pinupHistory(marks).filter((m) => m.sheetKey === key);
}

/** Anyone invited (any read role) sees Pinup history. Unknown role inside the vault still sees it. */
export function inviteeSeesPinupHistory(role: ProjectRole | string | null | undefined): boolean {
  const raw = String(role || "").trim();
  if (!raw) return true;
  return canReadProject(raw as ProjectRole);
}
