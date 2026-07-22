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

/** Mark frames that can download the exact host CAD file (original name + bytes). */
export async function enrichFramesWithCadDownload(
  projectId: string,
  frames: PublicChronicleFrame[],
): Promise<PublicChronicleFrame[]> {
  if (frames.length === 0) return frames;

  const [primaries, gosTips, projectTip] = await Promise.all([
    primaryCadByStateIds(frames.map((f) => f.stateId)),
    gosSheetTipsForProject(projectId),
    latestProjectPrimaryCad(projectId),
  ]);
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
      };
    };

    const primary = primaries.get(frame.stateId);
    if (primary) {
      return withOpen(
        {
          ...frame,
          filename: frame.filename ?? primary.filename,
          ext: frame.ext ?? primary.ext,
          fileKind: frame.fileKind ?? primary.fileKind,
          canDownload: true,
          downloadFilename: primary.filename,
          downloadKind: "state_primary" as const,
        },
        primary.filename,
        true,
      );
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
      return withOpen(
        {
          ...frame,
          stateId: projectTip.stateId,
          filename: frame.filename ?? projectTip.filename,
          ext: frame.ext ?? projectTip.ext,
          fileKind: frame.fileKind ?? projectTip.fileKind,
          canDownload: true,
          downloadFilename: projectTip.filename,
          downloadKind: "state_primary" as const,
        },
        projectTip.filename,
        true,
      );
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
