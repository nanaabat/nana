/**
 * Sheets = CAD files with moments (GOS Seals and/or OOO History on the same sheet_key).
 * GOS rows win for main tip; OOO-only sheets still appear on the vault desk.
 */

import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import type { GosMoment } from "@/lib/gos/types";
import {
  openHostFromSheetName,
  sheetKindFromExt,
  sheetKindLabel,
  type OpenHost,
  type SheetKind,
} from "@/lib/projects/vault-hub";
import { summarizeVaultSheets, type VaultSheetRow } from "@/lib/projects/vault-sheets";
import { deriveSheetClaim } from "@/lib/projects/sheet-claim";
import { derivePullRequired } from "@/lib/projects/pull-first";
import { GOS_LANE_MAIN } from "@/lib/gos/types";

export type OooSheetHint = {
  sheet_key: string;
  moment_count: number;
  latest_label: string | null;
  latest_at: string | null;
  tool: string | null;
};

const CAD_EXT = /\.(3dm|rvt|rfa|dwg|dxf|ai|indd|skp|step|stp|iges|igs|obj|fbx|stl|gh|ghx|pdf|png|jpg|jpeg)$/i;

/** Default sheet when history exists but filenames were not captured (vault title or slug). */
export function defaultSheetKeyForVault(input: {
  title: string;
  slug: string;
  tipFilename?: string | null;
}): string {
  const tip = String(input.tipFilename || "").trim();
  if (tip) return tip;
  const slug = String(input.slug || "").trim();
  if (slug && !/^untitled/i.test(slug)) {
    return CAD_EXT.test(slug) ? slug : `${slug}.3dm`;
  }
  const title = String(input.title || "").trim();
  if (title && !/^untitled vault$/i.test(title)) {
    const base = title
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 120);
    if (base) return CAD_EXT.test(base) ? base : `${base}.3dm`;
  }
  return "Untitled.3dm";
}

function normalizeSheetKey(raw: string | null | undefined): string | null {
  const s = String(raw || "")
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\.\/+/, "");
  if (!s) return null;
  if (s.includes("/")) {
    const base = s.split("/").filter(Boolean).pop();
    return base ? base.trim() : null;
  }
  return s;
}

function sheetKeyFromFrame(frame: PublicChronicleFrame): string | null {
  const fromName = normalizeSheetKey(frame.filename || frame.downloadFilename);
  if (fromName) return fromName;
  return null;
}

function bumpHint(map: Map<string, OooSheetHint>, key: string, frame: PublicChronicleFrame): void {
  const norm = key.toLowerCase();
  const cur = map.get(norm) ?? {
    sheet_key: key,
    moment_count: 0,
    latest_label: null,
    latest_at: null,
    tool: null,
  };
  cur.moment_count += 1;
  const at = String(frame.createdAt || "");
  if (!cur.latest_at || at.localeCompare(cur.latest_at) > 0) {
    cur.latest_at = at || cur.latest_at;
    cur.latest_label = frame.label || cur.latest_label;
    cur.tool = frame.tool ?? cur.tool;
  }
  map.set(norm, cur);
}

/** Collect sheet keys from Chronicle frames (OOO History / Echo moments). */
export function sheetHintsFromChronicleFrames(frames: PublicChronicleFrame[]): Map<string, OooSheetHint> {
  const map = new Map<string, OooSheetHint>();
  for (const frame of frames) {
    const key = sheetKeyFromFrame(frame);
    if (key) bumpHint(map, key, frame);
  }
  return map;
}

export function sheetHintsFromOooPayloads(
  rows: Array<{ payload?: unknown; happened_at?: string; change_unit_label?: string | null; source_tool?: string | null }>,
): Map<string, OooSheetHint> {
  const map = new Map<string, OooSheetHint>();
  for (const row of rows) {
    const payload =
      row.payload && typeof row.payload === "object" ? (row.payload as Record<string, unknown>) : {};
    const key =
      normalizeSheetKey(
        typeof payload.sheet_key === "string"
          ? payload.sheet_key
          : typeof payload.filename === "string"
            ? payload.filename
            : null,
      ) ?? null;
    if (!key) continue;
    const norm = key.toLowerCase();
    const at = String(row.happened_at || "");
    const cur = map.get(norm) ?? {
      sheet_key: key,
      moment_count: 0,
      latest_label: null,
      latest_at: null,
      tool: null,
    };
    cur.moment_count += 1;
    if (!cur.latest_at || at.localeCompare(cur.latest_at) > 0) {
      cur.latest_at = at || cur.latest_at;
      cur.latest_label =
        (typeof payload.change_unit_label === "string" && payload.change_unit_label.trim()) ||
        (row.change_unit_label != null ? String(row.change_unit_label).trim() : null) ||
        cur.latest_label;
      cur.tool =
        (typeof payload.host_tool === "string" && payload.host_tool) ||
        (row.source_tool != null ? String(row.source_tool) : null) ||
        cur.tool;
    }
    map.set(norm, cur);
  }
  return map;
}

export function mergeSheetHintMaps(...maps: Map<string, OooSheetHint>[]): Map<string, OooSheetHint> {
  const out = new Map<string, OooSheetHint>();
  for (const map of maps) {
    for (const [norm, hint] of map) {
      const cur = out.get(norm);
      if (!cur) {
        out.set(norm, { ...hint });
        continue;
      }
      cur.moment_count += hint.moment_count;
      if (
        hint.latest_at &&
        (!cur.latest_at || hint.latest_at.localeCompare(cur.latest_at) > 0)
      ) {
        cur.latest_at = hint.latest_at;
        cur.latest_label = hint.latest_label;
        cur.tool = hint.tool ?? cur.tool;
      }
    }
  }
  return out;
}

function oooHintToRow(hint: OooSheetHint): VaultSheetRow {
  const sheet_key = hint.sheet_key;
  const ext = sheet_key.includes(".") ? sheet_key.slice(sheet_key.lastIndexOf(".") + 1).toLowerCase() : "";
  const kind: SheetKind = ext ? sheetKindFromExt(sheet_key) : "model_3d";
  const tool = hint.tool;
  const host: OpenHost = openHostFromSheetName(sheet_key, tool);
  const claim = deriveSheetClaim({
    sheet_key,
    lane_keys: [GOS_LANE_MAIN],
    main_actor_id: null,
    claim_actor_id: null,
    claim_actor_label: null,
    claim_lane: null,
    claim_at: null,
  });
  return {
    sheet_key,
    ext,
    kind,
    kind_label: sheetKindLabel(kind),
    tool: tool || null,
    open_host: host,
    current_seal_id: null,
    main_tip_id: null,
    main_tip_label: hint.latest_label,
    main_tip_at: hint.latest_at,
    main_actor_id: null,
    current_git_commit: null,
    seal_engine: null,
    lane_keys: [GOS_LANE_MAIN],
    claim,
    pull_required: derivePullRequired({ main_tip_id: null, acked_tip_id: null }),
  };
}

/** GOS moments first; fill in OOO-only sheets from History / Chronicle. */
export function buildVaultSheetRows(input: {
  gosMoments: GosMoment[];
  oooHints: Map<string, OooSheetHint>;
}): VaultSheetRow[] {
  const gosRows = summarizeVaultSheets(input.gosMoments);
  const seen = new Set(gosRows.map((r) => r.sheet_key.toLowerCase()));
  const merged = [...gosRows];
  for (const hint of input.oooHints.values()) {
    if (seen.has(hint.sheet_key.toLowerCase())) continue;
    merged.push(oooHintToRow(hint));
    seen.add(hint.sheet_key.toLowerCase());
  }
  merged.sort((a, b) => a.sheet_key.localeCompare(b.sheet_key));
  return merged;
}

export function ensureDefaultSheetHint(
  frames: PublicChronicleFrame[],
  hints: Map<string, OooSheetHint>,
  defaultKey: string,
): Map<string, OooSheetHint> {
  if (frames.length === 0) return hints;
  if (hints.size > 0) return hints;
  const out = new Map(hints);
  const last = frames[frames.length - 1];
  out.set(defaultKey.toLowerCase(), {
    sheet_key: defaultKey,
    moment_count: frames.length,
    latest_label: last?.label ?? null,
    latest_at: last?.createdAt ?? null,
    tool: last?.tool ?? "rhino",
  });
  return out;
}
