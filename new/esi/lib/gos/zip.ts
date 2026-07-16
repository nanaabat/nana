/**
 * GOS Zip: human rejoin of two lanes on the same CAD sheet.
 *
 * Rules:
 * - Same sheet_key only (never cross .3dm / .rvt / other files).
 * - Host applies ops + preview; GOS never invents merge geometry.
 * - Accept Seals post-merge bytes onto into_lane (default main).
 */

import { normalizeGosLaneKey } from "@/lib/gos/lanes";
import { normalizeGosSheetKey } from "@/lib/gos/sheet-key";
import {
  GOS_LANE_MAIN,
  type GosMoment,
  type GosZipOp,
  type GosZipOpKind,
  type GosZipRecord,
} from "@/lib/gos/types";

export const GOS_ZIP_SCHEMA = "gos_zip_v1" as const;

export const GOS_ZIP_OP_KINDS: readonly GosZipOpKind[] = [
  "keep_ours",
  "keep_theirs",
  "transfer_in_place",
  "boolean_union",
  "boolean_difference",
  "boolean_intersection",
  "join",
  "keep_both_offset",
  "reparent",
  "instance_swap",
] as const;

const OP_SET = new Set<string>(GOS_ZIP_OP_KINDS);

export type GosZipSameSheetError = {
  code: "ZIP_CROSS_SHEET" | "ZIP_SHEET_MISMATCH" | "ZIP_STALE_OURS" | "ZIP_BAD_MOMENT";
  message: string;
};

/** Assert Zip is intra-sheet only. */
export function assertGosZipSameSheet(params: {
  ours: Pick<GosMoment, "id" | "sheet_key" | "vault_id">;
  theirs: Pick<GosMoment, "id" | "sheet_key" | "vault_id">;
  vaultId: string;
  sheetKey?: string | null;
}): { sheet_key: string } {
  if (params.ours.vault_id !== params.vaultId || params.theirs.vault_id !== params.vaultId) {
    const err: GosZipSameSheetError = {
      code: "ZIP_BAD_MOMENT",
      message: "ours_moment_id and theirs_moment_id must belong to this vault",
    };
    throw Object.assign(new Error(err.message), err);
  }
  const oursKey = normalizeGosSheetKey(params.ours.sheet_key);
  const theirsKey = normalizeGosSheetKey(params.theirs.sheet_key);
  if (oursKey !== theirsKey) {
    const err: GosZipSameSheetError = {
      code: "ZIP_CROSS_SHEET",
      message: `Zip requires the same sheet file (got ${oursKey} vs ${theirsKey}). Cross-file work is link/assemble, not Zip.`,
    };
    throw Object.assign(new Error(err.message), err);
  }
  if (params.sheetKey) {
    const want = normalizeGosSheetKey(params.sheetKey);
    if (want !== oursKey) {
      const err: GosZipSameSheetError = {
        code: "ZIP_SHEET_MISMATCH",
        message: `sheet_key ${want} does not match moment sheet ${oursKey}`,
      };
      throw Object.assign(new Error(err.message), err);
    }
  }
  return { sheet_key: oursKey };
}

/** Ours must be the current tip of into_lane before Zip Seals. */
export function assertGosZipOursIsTip(params: {
  oursMomentId: string;
  intoTip: GosMoment | null;
  intoLaneKey: string;
}): void {
  if (!params.intoTip) {
    const err: GosZipSameSheetError = {
      code: "ZIP_STALE_OURS",
      message: `No tip on lane ${params.intoLaneKey}; Seal a baseline before Zip`,
    };
    throw Object.assign(new Error(err.message), err);
  }
  if (params.intoTip.id !== params.oursMomentId) {
    const err: GosZipSameSheetError = {
      code: "ZIP_STALE_OURS",
      message:
        "ours_moment_id is not the current into-lane tip. Land the tip, re-apply Zip preview, then accept again.",
    };
    throw Object.assign(new Error(err.message), { ...err, into_tip_id: params.intoTip.id });
  }
}

export function parseGosZipOp(raw: unknown): GosZipOp {
  if (!raw || typeof raw !== "object") throw new Error("zip op must be an object");
  const row = raw as Record<string, unknown>;
  const op = String(row.op || "").trim() as GosZipOpKind;
  if (!OP_SET.has(op)) {
    throw new Error(`unsupported zip op: ${op || "(empty)"}`);
  }
  const out: GosZipOp = { op };
  if (row.object_id != null) out.object_id = String(row.object_id).trim();
  if (Array.isArray(row.object_ids)) {
    out.object_ids = row.object_ids.map((x) => String(x).trim()).filter(Boolean);
  }
  if (row.a != null) out.a = String(row.a).trim();
  if (row.b != null) out.b = String(row.b).trim();
  if (row.remove_source != null) out.remove_source = Boolean(row.remove_source);
  if (Array.isArray(row.offset) && row.offset.length >= 3) {
    out.offset = [Number(row.offset[0]), Number(row.offset[1]), Number(row.offset[2])];
  }
  if (row.note != null) out.note = String(row.note).slice(0, 500);

  switch (op) {
    case "keep_ours":
    case "keep_theirs":
    case "transfer_in_place":
    case "reparent":
    case "instance_swap":
    case "keep_both_offset":
      if (!out.object_id) throw new Error(`${op} requires object_id`);
      break;
    case "boolean_union":
    case "boolean_difference":
    case "boolean_intersection":
      if (!out.a || !out.b) throw new Error(`${op} requires a and b object ids`);
      break;
    case "join":
      if (!out.object_ids?.length && !out.object_id) {
        throw new Error("join requires object_ids or object_id");
      }
      break;
    default:
      break;
  }
  return out;
}

export function parseGosZipOps(raw: unknown): GosZipOp[] {
  if (raw == null) return [];
  if (!Array.isArray(raw)) throw new Error("ops must be an array");
  if (raw.length > 500) throw new Error("ops array is too long (max 500)");
  return raw.map(parseGosZipOp);
}

export function buildGosZipRecord(input: {
  sheet_key: string;
  ours_moment_id: string;
  theirs_moment_id: string;
  from_lane_key: string;
  into_lane_key?: string | null;
  host_tool?: string | null;
  ops: GosZipOp[];
  accepted_at?: string | null;
}): GosZipRecord {
  const sheet_key = normalizeGosSheetKey(input.sheet_key);
  const ours = String(input.ours_moment_id || "").trim();
  const theirs = String(input.theirs_moment_id || "").trim();
  if (!ours || !theirs) throw new Error("ours_moment_id and theirs_moment_id are required");
  if (ours === theirs) throw new Error("ours_moment_id and theirs_moment_id must differ");
  const into = normalizeGosLaneKey(input.into_lane_key ?? GOS_LANE_MAIN);
  const from = normalizeGosLaneKey(input.from_lane_key);
  if (from === into) {
    throw new Error("from_lane_key and into_lane_key must differ");
  }
  const host =
    input.host_tool != null && String(input.host_tool).trim()
      ? String(input.host_tool).trim().toLowerCase()
      : null;
  const accepted_at = input.accepted_at
    ? String(input.accepted_at)
    : new Date().toISOString();
  return {
    schema: GOS_ZIP_SCHEMA,
    sheet_key,
    ours_moment_id: ours,
    theirs_moment_id: theirs,
    from_lane_key: from,
    into_lane_key: into,
    host_tool: host,
    ops: input.ops,
    accepted_at,
  };
}

/** Merge zip record into host_delta host_payload (Mode A). */
export function attachZipToHostPayload(
  hostPayload: Record<string, unknown> | null | undefined,
  zip: GosZipRecord
): Record<string, unknown> {
  const base =
    hostPayload && typeof hostPayload === "object" && !Array.isArray(hostPayload)
      ? { ...hostPayload }
      : {};
  return { ...base, zip };
}

export function isGosZipRecord(v: unknown): v is GosZipRecord {
  if (!v || typeof v !== "object") return false;
  const r = v as Record<string, unknown>;
  return r.schema === GOS_ZIP_SCHEMA && typeof r.sheet_key === "string";
}
