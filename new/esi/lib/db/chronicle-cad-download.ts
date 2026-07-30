/**
 * Attach exact CAD download metadata to Chronicle frames.
 * Source of truth: state_files primary (commits / tip uploads) or GOS sheet_file tips.
 */

import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import { getVaultLinkByProjectId } from "@/lib/db/ooo-vault-links";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { designFileKind } from "@/lib/utils/file-kind";
import {
  GOS_MODE_SHEET_FILE,
  isGosSheetManifest,
  type GosManifest,
} from "@/lib/gos/types";
import { normalizeCadHostTool } from "@/lib/ooo/cad-host";
import { getProjectTipCadPointer } from "@/lib/ooo/tip-cad-pointer";

function openInCadLabelFor(tool: string | undefined, filename: string | undefined): string {
  const t = normalizeCadHostTool(tool);
  if (t === "rhino" || t === "grasshopper") return "Open in Rhino";
  if (t === "illustrator") return "Open in Illustrator";
  if (t === "revit") return "Open in Revit";
  if (t === "indesign") return "Open in InDesign";
  if (t === "autocad") return "Open in AutoCAD";
  const name = (filename || "").toLowerCase();
  if (name.endsWith(".3dm")) return "Open in Rhino";
  if (name.endsWith(".ai")) return "Open in Illustrator";
  if (name.endsWith(".rvt")) return "Open in Revit";
  if (name.endsWith(".indd")) return "Open in InDesign";
  if (name.endsWith(".dwg") || name.endsWith(".dxf")) return "Open in AutoCAD";
  return "Open in CAD";
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

type PrimaryCadHit = {
  stateId: string;
  filename: string;
  ext: string;
  fileKind: string;
};

function hitFromStateFileRow(row: Record<string, unknown>): PrimaryCadHit | null {
  const stateId = String(row.state_id || "").trim();
  const filename = String(row.original_filename || "").trim();
  const path = String(row.storage_path || "").trim();
  if (!stateId || !filename || !path) return null;
  const { ext, label: fileKind } = designFileKind(filename);
  return { stateId, filename, ext, fileKind };
}

async function primaryCadByStateIds(stateIds: string[]): Promise<Map<string, PrimaryCadHit>> {
  const out = new Map<string, PrimaryCadHit>();
  const ids = [...new Set(stateIds.filter(isUuid))];
  if (ids.length === 0) return out;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return out;

  const { data, error } = await admin
    .from("state_files")
    .select("state_id, original_filename, storage_path, sha256, artifact_role")
    .in("state_id", ids)
    .eq("artifact_role", "primary");

  if (error || !data?.length) return out;

  for (const row of data) {
    const hit = hitFromStateFileRow(row as Record<string, unknown>);
    if (!hit || out.has(hit.stateId)) continue;
    out.set(hit.stateId, hit);
  }
  return out;
}

/** Newest commit tip with a primary CAD file for this vault (Open Exact / Chronicle Download). */
async function latestProjectPrimaryCad(projectId: string): Promise<PrimaryCadHit | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const { data: states, error } = await admin
    .from("states")
    .select("id")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(24);

  if (error || !states?.length) return null;

  const stateIds = states.map((s) => String((s as { id: string }).id)).filter(isUuid);
  if (!stateIds.length) return null;

  const { data: files, error: filesErr } = await admin
    .from("state_files")
    .select("state_id, original_filename, storage_path, artifact_role, created_at")
    .in("state_id", stateIds)
    .eq("artifact_role", "primary");

  if (filesErr || !files?.length) return null;

  const byState = new Map<string, PrimaryCadHit>();
  for (const row of files) {
    const hit = hitFromStateFileRow(row as Record<string, unknown>);
    if (!hit || byState.has(hit.stateId)) continue;
    byState.set(hit.stateId, hit);
  }

  for (const id of stateIds) {
    const hit = byState.get(id);
    if (hit) return hit;
  }
  return null;
}

/**
 * Tip CAD attached to History moments via ooo_events.state_id
 * (Rhino Save/Seal sets client_event_id = Core record_id).
 */
async function tipCadByHistoryRecordIds(
  projectId: string,
  recordIds: string[],
): Promise<Map<string, PrimaryCadHit>> {
  const out = new Map<string, PrimaryCadHit>();
  const ids = [...new Set(recordIds.map((r) => r.trim()).filter(Boolean))];
  if (!ids.length) return out;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return out;

  const { data: events, error } = await admin
    .from("ooo_events")
    .select("client_event_id, state_id")
    .eq("project_id", projectId)
    .in("client_event_id", ids)
    .not("state_id", "is", null);

  if (error || !events?.length) return out;

  const stateIds = [
    ...new Set(
      events
        .map((e) => String((e as { state_id?: string }).state_id || "").trim())
        .filter(isUuid),
    ),
  ];
  if (!stateIds.length) return out;

  const primaries = await primaryCadByStateIds(stateIds);
  for (const row of events) {
    const recordId = String((row as { client_event_id?: string }).client_event_id || "").trim();
    const stateId = String((row as { state_id?: string }).state_id || "").trim();
    const hit = primaries.get(stateId);
    if (!recordId || !hit) continue;
    out.set(recordId, hit);
  }
  return out;
}

/** Seal tip record_ids for this vault (first-class Echo Seals). */
async function echoSealTipRecordIds(projectId: string): Promise<Set<string>> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return new Set();

  const link = await getVaultLinkByProjectId(projectId).catch(() => null);
  const vaultId = link?.vault_id?.trim();
  if (!vaultId) return new Set();

  const { data, error } = await admin
    .from("ooo_echo_seals")
    .select("tip_record_id")
    .eq("vault_id", vaultId)
    .limit(200);

  if (error || !data?.length) return new Set();
  return new Set(
    data
      .map((r) => String((r as { tip_record_id?: string }).tip_record_id || "").trim())
      .filter(Boolean),
  );
}

type GosTipHit = {
  momentId: string;
  vaultId: string;
  filename: string;
  ext: string;
  fileKind: string;
  sheetKey: string;
};

async function gosSheetTipsForProject(projectId: string): Promise<GosTipHit[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const vaultIds = new Set<string>([projectId]);
  const link = await getVaultLinkByProjectId(projectId).catch(() => null);
  if (link?.vault_id) vaultIds.add(link.vault_id);

  const tips: GosTipHit[] = [];
  for (const vaultId of vaultIds) {
    const { data, error } = await admin
      .from("gos_moments")
      .select("id, vault_id, sheet_key, mode, manifest, created_at")
      .eq("vault_id", vaultId)
      .eq("mode", GOS_MODE_SHEET_FILE)
      .order("created_at", { ascending: false })
      .limit(80);

    if (error || !data?.length) continue;

    const seenSheets = new Set<string>();
    for (const row of data) {
      const sheetKey = String((row as { sheet_key?: string }).sheet_key || "").trim();
      if (!sheetKey || seenSheets.has(sheetKey)) continue;
      const manifest = (row as { manifest?: GosManifest }).manifest;
      if (!manifest || !isGosSheetManifest(manifest)) continue;
      const filename = String(manifest.original_filename || sheetKey).trim();
      if (!filename) continue;
      seenSheets.add(sheetKey);
      const { ext, label: fileKind } = designFileKind(filename);
      tips.push({
        momentId: String((row as { id: string }).id),
        vaultId,
        filename,
        ext,
        fileKind,
        sheetKey,
      });
    }
  }
  return tips;
}

function applyPrimaryHit(
  frame: PublicChronicleFrame,
  hit: PrimaryCadHit,
): PublicChronicleFrame {
  return {
    ...frame,
    stateId: hit.stateId,
    filename: frame.filename ?? hit.filename,
    ext: frame.ext ?? hit.ext,
    fileKind: frame.fileKind ?? hit.fileKind,
    canDownload: true,
    downloadFilename: hit.filename,
    downloadKind: "state_primary" as const,
  };
}

/** Mark frames that can download the exact host CAD file (original name + bytes). */
export async function enrichFramesWithCadDownload(
  projectId: string,
  frames: PublicChronicleFrame[],
): Promise<PublicChronicleFrame[]> {
  if (frames.length === 0) return frames;

  const momentKeys = frames
    .flatMap((f) => [f.oooEventId, f.stateId])
    .filter((id): id is string => Boolean(id && String(id).trim()));

  const [primaries, gosTips, tipPointer, scannedTip, byRecord, sealTips] = await Promise.all([
    primaryCadByStateIds(frames.map((f) => f.stateId)),
    gosSheetTipsForProject(projectId),
    getProjectTipCadPointer(projectId),
    latestProjectPrimaryCad(projectId),
    tipCadByHistoryRecordIds(projectId, momentKeys),
    echoSealTipRecordIds(projectId),
  ]);
  const projectTip: PrimaryCadHit | null = tipPointer
    ? {
        stateId: tipPointer.stateId,
        filename: tipPointer.filename,
        ext: tipPointer.ext,
        fileKind: tipPointer.fileKind,
      }
    : scannedTip;
  const tipByFilename = new Map(gosTips.map((t) => [t.filename.toLowerCase(), t]));
  const tipBySheet = new Map(gosTips.map((t) => [t.sheetKey.toLowerCase(), t]));

  let attachedLatestGos = false;
  let attachedLatestTip = false;

  return frames.map((frame) => {
    const withOpen = (
      next: PublicChronicleFrame,
      filename: string | undefined,
      canDownload: boolean,
    ): PublicChronicleFrame => {
      const label = openInCadLabelFor(next.tool, filename);
      return {
        ...next,
        canOpenInCad: canDownload || normalizeCadHostTool(next.tool) !== "unknown",
        openInCadLabel: label,
        tipCadBlockedReason: canDownload ? undefined : "no_tip_on_project",
      };
    };

    const primary = primaries.get(frame.stateId);
    if (primary) {
      return withOpen(applyPrimaryHit(frame, primary), primary.filename, true);
    }

    // History moment (ooo_events.client_event_id / Core record_id) with tip CAD from Save/Seal.
    const recordKey = String(frame.oooEventId || frame.stateId || "").trim();
    const byMoment = recordKey ? byRecord.get(recordKey) : undefined;
    if (byMoment) {
      return withOpen(applyPrimaryHit(frame, byMoment), byMoment.filename, true);
    }

    // Seal tip row: if we have any tip CAD for that tip_record_id, expose Download on that moment.
    if (recordKey && sealTips.has(recordKey) && projectTip) {
      return withOpen(applyPrimaryHit(frame, projectTip), projectTip.filename, true);
    }

    const nameKey = (frame.filename || "").trim().toLowerCase();
    const gos =
      (nameKey && tipByFilename.get(nameKey)) ||
      (nameKey && tipBySheet.get(nameKey)) ||
      null;

    if (gos) {
      return withOpen(
        {
          ...frame,
          filename: frame.filename ?? gos.filename,
          ext: frame.ext ?? gos.ext,
          fileKind: frame.fileKind ?? gos.fileKind,
          canDownload: true,
          downloadFilename: gos.filename,
          downloadKind: "gos_sheet" as const,
          gosMomentId: gos.momentId,
          gosVaultId: gos.vaultId,
        },
        gos.filename,
        true,
      );
    }

    if (frame.isLatest && projectTip && !attachedLatestTip) {
      attachedLatestTip = true;
      return withOpen(applyPrimaryHit(frame, projectTip), projectTip.filename, true);
    }

    if (frame.isLatest && gosTips.length >= 1 && !attachedLatestGos) {
      attachedLatestGos = true;
      const tip = gosTips[0];
      return withOpen(
        {
          ...frame,
          filename: frame.filename ?? tip.filename,
          ext: frame.ext ?? tip.ext,
          fileKind: frame.fileKind ?? tip.fileKind,
          canDownload: true,
          downloadFilename: tip.filename,
          downloadKind: "gos_sheet" as const,
          gosMomentId: tip.momentId,
          gosVaultId: tip.vaultId,
        },
        tip.filename,
        true,
      );
    }

    // Vault tip fallback: once any tip .3dm exists, Download works on every scrubbed
    // History row (same tip file). Exact per-command rebuild stays Land in Rhino.
    if (projectTip) {
      return withOpen(applyPrimaryHit(frame, projectTip), projectTip.filename, true);
    }

    if (gosTips.length >= 1) {
      const tip = gosTips[0];
      return withOpen(
        {
          ...frame,
          filename: frame.filename ?? tip.filename,
          ext: frame.ext ?? tip.ext,
          fileKind: frame.fileKind ?? tip.fileKind,
          canDownload: true,
          downloadFilename: tip.filename,
          downloadKind: "gos_sheet" as const,
          gosMomentId: tip.momentId,
          gosVaultId: tip.vaultId,
        },
        tip.filename,
        true,
      );
    }

    return withOpen(
      {
        ...frame,
        canDownload: false,
        downloadFilename: undefined,
        downloadKind: undefined,
        gosMomentId: undefined,
        gosVaultId: undefined,
      },
      frame.filename,
      false,
    );
  });
}
