/**
 * Vault package manifest for Download vault / Desk pull (GitHub-like clone).
 * Fat zips are not used (serverless + huge .3dm). Clients fetch per-sheet signed URLs.
 */

import { getProjectForMember } from "@/lib/db/projects";
import {
  ensureCadDownloadFilename,
  getSignedDownloadUrlFromState,
  getStateByIdForMember,
} from "@/lib/db/states";
import { inspectTipCadReadiness } from "@/lib/ooo/tip-cad-pointer";
import { resolveVaultBindForProject } from "@/lib/ooo/resolve-vault-bind";
import type { VaultBindPayload } from "@/lib/ooo/vault-bind";
import { listGosLaneTips } from "@/lib/gos/moment-store";
import { GOS_LANE_MAIN } from "@/lib/gos/types";

export type VaultPackageSheet = {
  sheet_key: string;
  filename: string;
  source: "tip_cad" | "gos_tip";
  state_id?: string | null;
  moment_id?: string | null;
  byte_size: number | null;
  sha256: string | null;
  /** Present for tip_cad sheets (direct signed URL). GOS uses materialize on client. */
  download_url?: string | null;
};

export type VaultPackageManifest = {
  project_id: string;
  title: string;
  folder_name: string;
  lane_key: string;
  vault_bind: VaultBindPayload | null;
  sheets: VaultPackageSheet[];
  warnings: string[];
  empty: boolean;
};

/** Safe single-segment folder name from vault title. */
export function sanitizeVaultFolderName(title: string, fallback = "vault"): string {
  const raw = String(title || "").trim() || fallback;
  const cleaned = raw
    .replace(/\.\./g, "")
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^[_.\s]+/, "")
    .replace(/[_.\s]+$/, "")
    .trim();
  const base = cleaned.slice(0, 80) || fallback;
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(base)) return `${fallback}_${base}`;
  return base;
}

/** Dedupe filenames so Untitled.3dm ×2 → Untitled.3dm, Untitled__2.3dm. */
export function dedupeSheetFilenames(names: string[]): string[] {
  const used = new Map<string, number>();
  return names.map((raw) => {
    const name = ensureCadDownloadFilename(raw || "tip.3dm");
    const n = (used.get(name.toLowerCase()) || 0) + 1;
    used.set(name.toLowerCase(), n);
    if (n === 1) return name;
    const dot = name.lastIndexOf(".");
    if (dot <= 0) return `${name}__${n}`;
    return `${name.slice(0, dot)}__${n}${name.slice(dot)}`;
  });
}

export async function buildVaultPackageManifest(
  projectId: string,
  userId: string,
  options?: { laneKey?: string; email?: string | null; sheetKey?: string | null },
): Promise<VaultPackageManifest | null> {
  const project = await getProjectForMember(projectId, userId);
  if (!project) return null;

  const laneKey = String(options?.laneKey || GOS_LANE_MAIN).trim() || GOS_LANE_MAIN;
  const title = String(project.title || "vault").trim() || "vault";
  const folderName = sanitizeVaultFolderName(title);
  const warnings: string[] = [];
  const sheets: VaultPackageSheet[] = [];

  const vaultBind = await resolveVaultBindForProject(projectId, {
    userId,
    email: options?.email ?? null,
    sheetKey: options?.sheetKey ?? null,
    membershipRole: project.membership_role ?? null,
  }).catch(() => null);

  // 1) Echo tip CAD (Chronicle Download tip).
  const tip = await inspectTipCadReadiness(projectId);
  if (tip.tip_ready && tip.tip_state_id && tip.tip_byte_size !== 0) {
    const state = await getStateByIdForMember(tip.tip_state_id, userId);
    if (state) {
      const signed = await getSignedDownloadUrlFromState(state, "primary");
      if (signed?.url && signed.byteSize !== 0) {
        sheets.push({
          sheet_key: signed.filename,
          filename: signed.filename,
          source: "tip_cad",
          state_id: tip.tip_state_id,
          moment_id: null,
          byte_size: signed.byteSize,
          sha256: tip.tip_sha256,
          download_url: signed.url,
        });
      } else {
        warnings.push("Tip CAD pointer exists but download bytes are missing.");
      }
    } else {
      warnings.push("Tip CAD not readable for this member.");
    }
  }

  // 2) GOS main-lane tips (multi-sheet vaults). Client materializes by moment_id.
  try {
    const gosVaultId = vaultBind?.vault_id || projectId;
    const tips = await listGosLaneTips({ vaultId: gosVaultId, laneKey });
    for (const m of tips) {
      const key = String(m.sheet_key || "").trim();
      if (!key) continue;
      const filename = ensureCadDownloadFilename(key);
      // Skip if same filename already covered by tip_cad with same identity.
      const already = sheets.some(
        (s) => s.filename.toLowerCase() === filename.toLowerCase() && s.source === "tip_cad",
      );
      if (already) continue;
      const size =
        m.manifest && "total_size" in m.manifest
          ? Number((m.manifest as { total_size?: number }).total_size ?? 0)
          : null;
      if (size === 0) {
        warnings.push(`Skipped empty GOS tip ${filename}.`);
        continue;
      }
      sheets.push({
        sheet_key: key,
        filename,
        source: "gos_tip",
        state_id: null,
        moment_id: m.id,
        byte_size: size != null && Number.isFinite(size) ? size : null,
        sha256:
          m.manifest && "file_blob_hash" in m.manifest
            ? String((m.manifest as { file_blob_hash?: string }).file_blob_hash || "") || null
            : null,
        download_url: null,
      });
    }
  } catch {
    // GOS optional when schema missing.
  }

  const filenames = dedupeSheetFilenames(sheets.map((s) => s.filename));
  sheets.forEach((s, i) => {
    s.filename = filenames[i]!;
    s.sheet_key = s.sheet_key || s.filename;
  });

  if (sheets.length > 20) {
    warnings.push(`Large vault (${sheets.length} sheets). Desk Download is recommended.`);
  }
  const totalBytes = sheets.reduce((n, s) => n + (s.byte_size || 0), 0);
  if (totalBytes > 500 * 1024 * 1024) {
    warnings.push("Vault tips exceed 500 MB total. Pull may take a while.");
  }

  return {
    project_id: projectId,
    title,
    folder_name: folderName,
    lane_key: laneKey,
    vault_bind: vaultBind,
    sheets,
    warnings,
    empty: sheets.length === 0,
  };
}
