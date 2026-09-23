import type { OooMoment } from "@/types/ooo-moment";
import type {
  EchoSeal,
  EchoSealActions,
  EchoSealKind,
} from "@/types/ooo-echo-seal";

/**
 * Echo Seal helpers.
 *
 * Seal = immutable remembered state of a Sheet (see lib/vault/core-model.ts).
 * Echo Seal row = product object on a tip moment; metadata may change, tip state does not.
 */

export type DerivedSeal = {
  record_id: string;
  timeline_id: string;
  name: string;
  sealed_at: string;
  label: string | null;
  command: string | null;
  auto: boolean;
};

const SEAL_PREFIX = "[seal] ";

export function isSealMoment(m: Pick<OooMoment, "command" | "label">): boolean {
  if (m.command === "OooSeal") return true;
  const label = (m.label ?? "").trim();
  return label.toLowerCase().startsWith("[seal]");
}

export function sealNameFromMoment(m: Pick<OooMoment, "label" | "command">): string {
  const label = (m.label ?? "").trim();
  if (label.toLowerCase().startsWith("[seal]")) {
    const rest = label.slice(SEAL_PREFIX.length).trim();
    if (rest) return rest;
  }
  if (label) return label;
  return "Sealed tip";
}

export function isAutoSealName(name: string): boolean {
  return /^auto\s*[·•.\-]/i.test(name.trim());
}

export function kindFromName(name: string, explicit?: EchoSealKind): EchoSealKind {
  if (explicit) return explicit;
  if (/^auto\s*[·•.\-]/i.test(name) && /recover/i.test(name)) return "crash";
  if (/^auto\s*[·•.\-]/i.test(name) && /session/i.test(name)) return "session";
  if (/^nudge\s*[·•.\-]/i.test(name)) return "nudge";
  return "manual";
}

/** Legacy: derive seals from moments when table empty / backfill. */
export function deriveSealsFromMoments(moments: OooMoment[]): DerivedSeal[] {
  const seals: DerivedSeal[] = [];
  for (const m of moments) {
    if (!isSealMoment(m)) continue;
    const name = sealNameFromMoment(m);
    seals.push({
      record_id: m.record_id,
      timeline_id: m.timeline_id || "tl_main",
      name,
      sealed_at: m.recorded_at,
      label: m.label,
      command: m.command,
      auto: isAutoSealName(name),
    });
  }
  return seals.sort((a, b) => b.sealed_at.localeCompare(a.sealed_at));
}

/**
 * Explicit span for a tip: after previous seal tip on same timeline, through this tip.
 * `from_record_id` is the previous seal tip (exclusive start marker); moments after it belong to this seal.
 */
export function resolveSpanFromMoments(
  moments: OooMoment[],
  tipRecordId: string,
  timelineId: string
): { from_record_id: string | null; to_record_id: string } {
  const ordered = [...moments]
    .filter((m) => (m.timeline_id || "tl_main") === timelineId)
    .sort((a, b) => a.recorded_at.localeCompare(b.recorded_at));

  const tipIdx = ordered.findIndex((m) => m.record_id === tipRecordId);
  if (tipIdx < 0) {
    return { from_record_id: null, to_record_id: tipRecordId };
  }

  let prevSealTip: string | null = null;
  for (let i = tipIdx - 1; i >= 0; i--) {
    const m = ordered[i]!;
    if (isSealMoment(m)) {
      prevSealTip = m.record_id;
      break;
    }
  }

  return { from_record_id: prevSealTip, to_record_id: tipRecordId };
}

/** Merge two moment lists by record id. Table rows win on label / command. */
export function mergeMomentsByRecordId(
  primary: OooMoment[],
  extra: OooMoment[],
): OooMoment[] {
  const byId = new Map<string, OooMoment>();
  for (const m of extra) {
    const id = String(m.record_id || "").trim();
    if (id) byId.set(id, m);
  }
  for (const m of primary) {
    const id = String(m.record_id || "").trim();
    if (!id) continue;
    const prior = byId.get(id);
    byId.set(id, prior ? { ...prior, ...m, label: m.label || prior.label } : m);
  }
  return [...byId.values()].sort(
    (a, b) =>
      String(a.recorded_at).localeCompare(String(b.recorded_at)) ||
      String(a.record_id).localeCompare(String(b.record_id)),
  );
}

/** Moments in a Seal's span (exclusive previous tip → inclusive this tip). */
export function momentsInSealSpan(
  moments: OooMoment[],
  seal: Pick<
    EchoSeal,
    "timeline_id" | "span_from_record_id" | "span_to_record_id" | "tip_record_id"
  >
): OooMoment[] {
  const timelineId = seal.timeline_id || "tl_main";
  const ordered = [...moments]
    .filter((m) => (m.timeline_id || "tl_main") === timelineId)
    .sort((a, b) => a.recorded_at.localeCompare(b.recorded_at));

  const toId = seal.span_to_record_id || seal.tip_record_id;
  const toIdx = ordered.findIndex((m) => m.record_id === toId);
  if (toIdx < 0) return [];

  let start = 0;
  if (seal.span_from_record_id) {
    const fromIdx = ordered.findIndex((m) => m.record_id === seal.span_from_record_id);
    start = fromIdx >= 0 ? fromIdx + 1 : 0;
  }

  return ordered.slice(start, toIdx + 1);
}

/** @deprecated use momentsInSealSpan with EchoSeal */
export function momentsUnderSeal(
  moments: OooMoment[],
  sealRecordId: string
): { seal: DerivedSeal | null; moments: OooMoment[] } {
  const ordered = [...moments].sort((a, b) =>
    a.recorded_at.localeCompare(b.recorded_at)
  );
  const sealIdx = ordered.findIndex((m) => m.record_id === sealRecordId);
  if (sealIdx < 0) return { seal: null, moments: [] };

  const sealMoment = ordered[sealIdx]!;
  const timelineId = sealMoment.timeline_id || "tl_main";
  const span = resolveSpanFromMoments(moments, sealRecordId, timelineId);
  const window = momentsInSealSpan(moments, {
    timeline_id: timelineId,
    span_from_record_id: span.from_record_id,
    span_to_record_id: span.to_record_id,
    tip_record_id: sealRecordId,
  });

  const name = isSealMoment(sealMoment)
    ? sealNameFromMoment(sealMoment)
    : sealMoment.label?.trim() || "Sealed tip";

  return {
    seal: {
      record_id: sealMoment.record_id,
      timeline_id: timelineId,
      name,
      sealed_at: sealMoment.recorded_at,
      label: sealMoment.label,
      command: sealMoment.command,
      auto: isAutoSealName(name),
    },
    moments: window,
  };
}

export function sealActions(input: {
  seal: EchoSeal;
  projectUrl: string;
  appOrigin?: string;
}): EchoSealActions {
  const origin = (input.appOrigin ?? "").replace(/\/+$/, "");
  const sealUrl = `${origin}/echo/seals?vault_id=${encodeURIComponent(input.seal.vault_id)}&seal_id=${encodeURIComponent(input.seal.id)}`;
  return {
    seal_url: sealUrl || `/echo/seals?vault_id=${input.seal.vault_id}&seal_id=${input.seal.id}`,
    project_url: input.projectUrl,
    chronicle_hint: "Open Chronicle to scrub this tip and nearby moments.",
    compare_hint: "In Rhino: History → select this Seal → Compare (Looking vs Working).",
    knife_hint: "In Rhino: Knife from this Seal to explore without leaving the vault.",
    fork_hint: "Fork from this Seal for a new vault with tip CAD + history.",
    land_hint: "In Rhino: click the Seal tip (or any moment under it) in History / Seal picker to preview exact geometry, then Land here. Same path as any moment (OOO Law 3.6).",
    mist_boundary:
      "Echo Seal is a solo milestone. Mist Checkpoint is live-collab publish. They stay separate.",
  };
}

export function sheetLabel(sheetId: string | null, sheetPath: string | null): string {
  if (sheetId?.trim()) return sheetId.trim();
  if (sheetPath?.trim()) {
    const parts = sheetPath.replace(/\\/g, "/").split("/");
    return parts[parts.length - 1] || sheetPath;
  }
  return "Sheet";
}

export function promiseCopy(promise: EchoSeal["promise"]): string {
  switch (promise) {
    case "last_synced_tip":
      return "Last tip synced to Core before crash (viewport may have had newer unsaved edits).";
    case "viewport_unknown":
      return "Sealed without confirming viewport matched Core tip.";
    default:
      return "Named tip on the sheet.";
  }
}
