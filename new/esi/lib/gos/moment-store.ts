/**
 * GOS moments — geometry Seals on OOO (append-only intent). TEROS owns lanes and Fold.
 */

import { createSupabaseServerClient } from "@/lib/db/server";
import { validateGosChunkCoverage } from "@/lib/gos/chunk";
import { gosConcurrentLaneKey, normalizeGosLaneKey } from "@/lib/gos/lanes";
import { assertSha256Hex, extensionFromFilename, normalizeGosSheetKey } from "@/lib/gos/sheet-key";
import { gosAssertPiecesPresent } from "@/lib/gos/piece-store";
import {
  GOS_HASH_ALGO,
  GOS_LANE_MAIN,
  GOS_MODE_HOST_DELTA,
  GOS_MODE_SHEET_FILE,
  type GosChunkRef,
  type GosConcurrentSubmit,
  type GosHostDeltaManifest,
  type GosManifest,
  type GosMoment,
  type GosMomentMode,
  type GosSheetManifest,
  type GosZipRecord,
  isGosHostDeltaManifest,
  isGosSheetManifest,
} from "@/lib/gos/types";

const MOMENT_SELECT =
  "id, vault_id, created_by, parent_moment_id, label, sheet_key, lane_key, mode, manifest, created_at";

function gosMomentsMissing(msg: string): boolean {
  return /gos_moments|relation .* does not exist|schema cache|PGRST/i.test(msg);
}

function parseMode(raw: unknown): GosMomentMode {
  return raw === GOS_MODE_HOST_DELTA ? GOS_MODE_HOST_DELTA : GOS_MODE_SHEET_FILE;
}

function rowToMoment(row: Record<string, unknown>): GosMoment {
  const mode = parseMode(row.mode);
  const manifest = row.manifest as GosManifest;
  return {
    id: String(row.id),
    vault_id: String(row.vault_id),
    created_by: String(row.created_by),
    parent_moment_id: row.parent_moment_id != null ? String(row.parent_moment_id) : null,
    label: String(row.label || ""),
    sheet_key: String(row.sheet_key || ""),
    lane_key: String(row.lane_key || GOS_LANE_MAIN),
    mode,
    manifest,
    created_at: String(row.created_at || ""),
  };
}

export function buildGosSheetManifest(input: {
  sheet_key: string;
  original_filename: string;
  total_size: number;
  chunk_size: number | null;
  file_blob_hash: string;
  chunks: GosChunkRef[];
  zip?: GosZipRecord | null;
  collab?: GosSheetManifest["collab"];
}): GosSheetManifest {
  const sheet_key = normalizeGosSheetKey(input.sheet_key);
  const original_filename = String(input.original_filename || "").trim() || sheet_key;
  const file_blob_hash = assertSha256Hex(input.file_blob_hash);
  const total_size = Number(input.total_size);
  validateGosChunkCoverage(total_size, input.chunks);
  for (const c of input.chunks) {
    assertSha256Hex(c.blob_hash);
  }
  const manifest: GosSheetManifest = {
    schema: "gos_sheet_manifest_v1",
    sheet_key,
    original_filename,
    ext: extensionFromFilename(original_filename),
    total_size,
    chunk_size: input.chunk_size,
    hash_algo: GOS_HASH_ALGO,
    file_blob_hash,
    chunks: [...input.chunks].sort((a, b) => a.index - b.index),
  };
  if (input.zip) {
    if (normalizeGosSheetKey(input.zip.sheet_key) !== sheet_key) {
      throw new Error("zip.sheet_key must match manifest sheet_key");
    }
    manifest.zip = input.zip;
  }
  if (input.collab) {
    manifest.collab = input.collab;
  }
  return manifest;
}

export function buildGosHostDeltaManifest(input: {
  sheet_key: string;
  host_tool: string;
  document_key: string;
  pieces: GosChunkRef[];
  baseline_moment_id?: string | null;
  host_payload?: Record<string, unknown> | null;
}): GosHostDeltaManifest {
  const sheet_key = normalizeGosSheetKey(input.sheet_key);
  const host_tool = String(input.host_tool || "").trim().toLowerCase();
  const document_key = String(input.document_key || "").trim() || sheet_key;
  if (!host_tool) throw new Error("host_tool is required for host_delta");
  if (!input.pieces.length) throw new Error("host_delta pieces must not be empty");
  for (const c of input.pieces) {
    assertSha256Hex(c.blob_hash);
    if (c.kind !== "geometry" && c.kind !== "sheet_chunk" && c.kind !== "sheet_whole") {
      throw new Error(`invalid piece kind: ${c.kind}`);
    }
  }
  return {
    schema: "gos_host_delta_manifest_v1",
    sheet_key,
    host_tool,
    document_key,
    hash_algo: GOS_HASH_ALGO,
    baseline_moment_id: input.baseline_moment_id || null,
    pieces: [...input.pieces].sort((a, b) => a.index - b.index),
    host_payload: input.host_payload ?? null,
  };
}

function pieceListFromManifest(manifest: GosManifest): Array<{ blob_hash: string; byte_size: number }> {
  if (isGosSheetManifest(manifest)) {
    return manifest.chunks.map((c) => ({ blob_hash: c.blob_hash, byte_size: c.byte_size }));
  }
  if (isGosHostDeltaManifest(manifest)) {
    return manifest.pieces.map((c) => ({ blob_hash: c.blob_hash, byte_size: c.byte_size }));
  }
  throw new Error("Unsupported GOS manifest schema");
}

function sheetKeyFromManifest(manifest: GosManifest): string {
  return normalizeGosSheetKey(manifest.sheet_key);
}

export type CreateGosMomentResult = {
  moment: GosMoment;
  concurrent: boolean;
  concurrent_submit: GosConcurrentSubmit | null;
};

export async function createGosMoment(params: {
  vaultId: string;
  actorUserId: string;
  label: string;
  parentMomentId?: string | null;
  laneKey?: string | null;
  mode?: GosMomentMode;
  manifest: GosManifest;
  thread?: import("@/lib/vault/sheet-thread").ParsedSheetThreadInput;
}): Promise<CreateGosMomentResult> {
  const label = String(params.label || "").trim();
  if (!label) throw new Error("label is required");
  if (label.length > 500) throw new Error("label is too long");

  const mode = params.mode ?? (isGosHostDeltaManifest(params.manifest) ? GOS_MODE_HOST_DELTA : GOS_MODE_SHEET_FILE);
  const manifest =
    mode === GOS_MODE_HOST_DELTA
      ? isGosHostDeltaManifest(params.manifest)
        ? params.manifest
        : buildGosHostDeltaManifest(params.manifest as unknown as Parameters<typeof buildGosHostDeltaManifest>[0])
      : isGosSheetManifest(params.manifest)
        ? buildGosSheetManifest(params.manifest)
        : buildGosSheetManifest(params.manifest as unknown as Parameters<typeof buildGosSheetManifest>[0]);

  await gosAssertPiecesPresent({
    ownerUserId: params.actorUserId,
    chunks: pieceListFromManifest(manifest),
  });

  const sheetKey = sheetKeyFromManifest(manifest);
  let laneKey = normalizeGosLaneKey(params.laneKey ?? GOS_LANE_MAIN);
  const parentMomentId = params.parentMomentId ? String(params.parentMomentId).trim() : null;

  if (parentMomentId) {
    const parent = await getGosMomentById({
      momentId: parentMomentId,
      vaultId: params.vaultId,
    });
    if (!parent) throw new Error("parent_moment_id not found in this vault");
  }

  const tip = await getGosHeadMoment({
    vaultId: params.vaultId,
    sheetKey,
    laneKey,
  });

  let concurrent = false;
  let concurrentSubmit: GosConcurrentSubmit | null = null;
  let mainHeadBefore: string | null = tip?.id ?? null;

  // Stale parent vs tip → land on auto concurrent lane (never silent main overwrite).
  if (tip && parentMomentId !== tip.id) {
    laneKey = gosConcurrentLaneKey(params.actorUserId);
    concurrent = true;
  } else if (!tip && parentMomentId) {
    throw new Error("parent_moment_id set but lane has no tip yet (omit parent for genesis)");
  }

  const supabase = await createSupabaseServerClient();
  const id = crypto.randomUUID();
  const { data, error } = await supabase
    .from("gos_moments")
    .insert({
      id,
      vault_id: params.vaultId,
      created_by: params.actorUserId,
      parent_moment_id: parentMomentId,
      label,
      sheet_key: sheetKey,
      lane_key: laneKey,
      mode,
      manifest,
    })
    .select(MOMENT_SELECT)
    .single();

  if (error) {
    const msg = String(error.message || "");
    if (gosMomentsMissing(msg)) {
      throw new Error(
        "GOS moments schema not available. Apply migration gos_moments / gos_lanes before sealing."
      );
    }
    if (/lane_key|column .* does not exist/i.test(msg)) {
      throw new Error(
        "GOS lanes not available. Apply migration 20260724120000_gos_lanes_and_host_delta."
      );
    }
    throw new Error(msg);
  }

  let moment = rowToMoment(data as Record<string, unknown>);

  // Tip race: two Seals from same parent (or dual genesis) on same lane → first-wins; demote later.
  if (!concurrent) {
    const siblings = await listSiblingMoments({
      vaultId: params.vaultId,
      sheetKey,
      laneKey,
      parentMomentId,
    });
    if (siblings.length > 1) {
      const winner = [...siblings].sort((a, b) =>
        a.created_at === b.created_at
          ? a.id.localeCompare(b.id)
          : a.created_at.localeCompare(b.created_at)
      )[0];
      if (winner && winner.id !== moment.id) {
        const demotedLane = gosConcurrentLaneKey(params.actorUserId);
        const { data: moved, error: moveErr } = await supabase
          .from("gos_moments")
          .update({ lane_key: demotedLane })
          .eq("id", moment.id)
          .eq("vault_id", params.vaultId)
          .select(MOMENT_SELECT)
          .single();
        if (moveErr) throw new Error(moveErr.message);
        moment = rowToMoment(moved as Record<string, unknown>);
        concurrent = true;
        mainHeadBefore = winner.id;
      }
    }
  }

  if (concurrent) {
    concurrentSubmit = {
      code: "CONCURRENT_SUBMIT",
      main_head: mainHeadBefore,
      your_moment_id: moment.id,
      your_lane_key: moment.lane_key,
      base_moment_id: parentMomentId,
      theirs_moment_id: mainHeadBefore,
      message:
        "Main tip moved. Your Seal is saved on a concurrent lane. Land main or keep working on your lane. Zip later (human).",
    };
  } else if (moment.lane_key === GOS_LANE_MAIN) {
    void import("@/lib/db/vault-sheets").then(({ setCurrentGosSeal }) =>
      setCurrentGosSeal({
        projectId: params.vaultId,
        sheetKey: moment.sheet_key,
        sealId: moment.id,
        actorUserId: params.actorUserId,
        laneKey: moment.lane_key,
        thread: params.thread,
      }).catch(() => null)
    );
  }

  return { moment, concurrent, concurrent_submit: concurrentSubmit };
}

async function listSiblingMoments(params: {
  vaultId: string;
  sheetKey: string;
  laneKey: string;
  parentMomentId: string | null;
}): Promise<GosMoment[]> {
  const supabase = await createSupabaseServerClient();
  let q = supabase
    .from("gos_moments")
    .select(MOMENT_SELECT)
    .eq("vault_id", params.vaultId)
    .eq("sheet_key", normalizeGosSheetKey(params.sheetKey))
    .eq("lane_key", normalizeGosLaneKey(params.laneKey));
  if (params.parentMomentId) {
    q = q.eq("parent_moment_id", params.parentMomentId);
  } else {
    q = q.is("parent_moment_id", null);
  }
  const { data, error } = await q;
  if (error) {
    const msg = String(error.message || "");
    if (gosMomentsMissing(msg)) return [];
    throw new Error(msg);
  }
  return (data ?? []).map((row) => rowToMoment(row as Record<string, unknown>));
}

export async function listGosMoments(params: {
  vaultId: string;
  sheetKey?: string | null;
  laneKey?: string | null;
  limit?: number;
}): Promise<GosMoment[]> {
  const supabase = await createSupabaseServerClient();
  const limit = Math.min(Math.max(Number(params.limit) || 50, 1), 200);
  let q = supabase
    .from("gos_moments")
    .select(MOMENT_SELECT)
    .eq("vault_id", params.vaultId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (params.sheetKey) {
    q = q.eq("sheet_key", normalizeGosSheetKey(params.sheetKey));
  }
  if (params.laneKey) {
    q = q.eq("lane_key", normalizeGosLaneKey(params.laneKey));
  }
  const { data, error } = await q;
  if (error) {
    const msg = String(error.message || "");
    if (gosMomentsMissing(msg)) return [];
    throw new Error(msg);
  }
  return (data ?? []).map((row) => rowToMoment(row as Record<string, unknown>));
}

export async function getGosMomentById(params: {
  momentId: string;
  vaultId: string;
}): Promise<GosMoment | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("gos_moments")
    .select(MOMENT_SELECT)
    .eq("id", params.momentId)
    .eq("vault_id", params.vaultId)
    .maybeSingle();
  if (error) {
    const msg = String(error.message || "");
    if (gosMomentsMissing(msg)) return null;
    throw new Error(msg);
  }
  if (!data) return null;
  return rowToMoment(data as Record<string, unknown>);
}

export async function getGosHeadMoment(params: {
  vaultId: string;
  sheetKey: string;
  laneKey?: string | null;
}): Promise<GosMoment | null> {
  const list = await listGosMoments({
    vaultId: params.vaultId,
    sheetKey: params.sheetKey,
    laneKey: params.laneKey ?? GOS_LANE_MAIN,
    limit: 1,
  });
  return list[0] ?? null;
}

/**
 * Tip moment per sheet_key on a lane (newest first scan).
 * Used for vault pull (materialize all tips into linked folder).
 */
export async function listGosLaneTips(params: {
  vaultId: string;
  laneKey?: string | null;
  limitPerScan?: number;
}): Promise<GosMoment[]> {
  const laneKey = params.laneKey ?? GOS_LANE_MAIN;
  const scan = await listGosMoments({
    vaultId: params.vaultId,
    laneKey,
    limit: Math.min(Math.max(Number(params.limitPerScan) || 200, 1), 500),
  });
  const seen = new Set<string>();
  const tips: GosMoment[] = [];
  for (const m of scan) {
    if (!m.sheet_key || seen.has(m.sheet_key)) continue;
    // Only sheet_file tips for vault folder materialize (host_delta needs host apply).
    if (m.mode === GOS_MODE_HOST_DELTA) continue;
    seen.add(m.sheet_key);
    tips.push(m);
  }
  tips.sort((a, b) => a.sheet_key.localeCompare(b.sheet_key));
  return tips;
}
