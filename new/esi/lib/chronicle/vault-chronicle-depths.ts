/**
 * Vault Chronicle three depths: sheets → Seals → Moments.
 * Pure helpers so desk UI and tests stay aligned.
 * Keep this module client-safe (no node:crypto / next/headers imports).
 */

import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import type { VaultSheetRow } from "@/lib/projects/vault-sheets";
import type { EchoSeal } from "@/types/ooo-echo-seal";
import type { OooMoment } from "@/types/ooo-moment";

export type ChronicleDepth = "sheets" | "seals" | "moments";

export type VaultSheetChronicleCard = VaultSheetRow & {
  cover_preview_url: string | null;
  seal_count: number;
  moment_count: number;
  ooo_vault_id: string | null;
};

function viewportPreviewApiUrl(projectId: string, clientEventId: string): string {
  return `/api/projects/${encodeURIComponent(projectId)}/ooo/viewport/preview?client_event_id=${encodeURIComponent(clientEventId)}`;
}

function viewportStudioPreviewApiUrl(projectId: string, clientEventId: string): string {
  return `${viewportPreviewApiUrl(projectId, clientEventId)}&role=studio`;
}

function sheetKeyOf(frame: PublicChronicleFrame): string | null {
  const raw = String(frame.filename || frame.downloadFilename || "").trim();
  if (!raw) return null;
  const base = raw.replace(/\\/g, "/").split("/").filter(Boolean).pop();
  return base?.trim() || null;
}

export function framesForSheet(
  frames: PublicChronicleFrame[],
  sheetKey: string,
): PublicChronicleFrame[] {
  const want = sheetKey.trim().toLowerCase();
  if (!want) return frames;
  return frames.filter((f) => {
    const key = sheetKeyOf(f)?.toLowerCase();
    if (!key) return frames.length <= 1; // untitled / single-sheet vault
    return key === want;
  });
}

/** Seals chronicle: Seal tips (+ Working when labeled). */
export function sealFramesForSheet(
  frames: PublicChronicleFrame[],
  sheetKey: string,
): PublicChronicleFrame[] {
  const sheetFrames = framesForSheet(frames, sheetKey);
  const seals = sheetFrames.filter((f) => f.isSealTip);
  if (seals.length > 0) return seals;
  // Fallback: tip-looking frames with seal notes, else latest only so the depth is never empty.
  const noted = sheetFrames.filter((f) => Boolean(f.sealNote?.trim()));
  if (noted.length > 0) return noted;
  return sheetFrames.slice(-1);
}

export function attachSheetChronicleCovers(input: {
  sheets: VaultSheetRow[];
  frames: PublicChronicleFrame[];
  oooVaultId?: string | null;
}): VaultSheetChronicleCard[] {
  const oooVaultId = input.oooVaultId?.trim() || null;
  return input.sheets.map((sheet) => {
    const sheetFrames = framesForSheet(input.frames, sheet.sheet_key);
    const sealTips = sheetFrames.filter((f) => f.isSealTip);
    const cover =
      sealTips.length > 0
        ? [...sealTips].reverse().find((f) => f.previewUrl)?.previewUrl ?? null
        : [...sheetFrames].reverse().find((f) => f.previewUrl)?.previewUrl ?? null;
    return {
      ...sheet,
      cover_preview_url: cover,
      seal_count: sealTips.length,
      moment_count: sheetFrames.length,
      ooo_vault_id: oooVaultId,
    };
  });
}

/** Vault-wide face: latest Seal tip still, else latest image frame. */
export function coverPreviewFromFrames(frames: PublicChronicleFrame[]): string | null {
  const seals = frames.filter((f) => f.isSealTip && f.previewUrl);
  if (seals.length > 0) return seals[seals.length - 1]?.previewUrl ?? null;
  const any = [...frames].reverse().find((f) => f.previewUrl);
  return any?.previewUrl ?? null;
}

/** Map Echo Seal span moments → chronicle frames (witness stills by record id). */
export function framesFromSealMoments(input: {
  projectId: string;
  moments: OooMoment[];
  seal: EchoSeal;
  existingFrames?: PublicChronicleFrame[];
}): PublicChronicleFrame[] {
  const byRecord = new Map<string, PublicChronicleFrame>();
  for (const f of input.existingFrames ?? []) {
    const id = String(f.oooEventId || "").trim();
    if (id) byRecord.set(id, f);
  }

  const tipId = String(input.seal.tip_record_id || "").trim();
  const out: PublicChronicleFrame[] = [];
  const sorted = [...input.moments].sort((a, b) =>
    String(a.recorded_at).localeCompare(String(b.recorded_at)),
  );

  for (let i = 0; i < sorted.length; i++) {
    const m = sorted[i];
    const recordId = String(m.record_id || "").trim();
    if (!recordId) continue;
    const prior = byRecord.get(recordId);
    const isTip = recordId === tipId;
    const previewUrl =
      prior?.previewUrl ??
      (isTip
        ? viewportStudioPreviewApiUrl(input.projectId, recordId)
        : viewportPreviewApiUrl(input.projectId, recordId));
    out.push({
      stateId: prior?.stateId ?? recordId,
      label: m.label?.trim() || prior?.label || "Moment",
      previewUrl,
      previewKind: previewUrl ? "image" : "none",
      createdAt: m.recorded_at,
      index: i + 1,
      filename: prior?.filename,
      ext: prior?.ext,
      fileKind: prior?.fileKind,
      isLatest: i === sorted.length - 1,
      eventKind: prior?.eventKind ?? "action",
      actorLabel: m.actor ?? prior?.actorLabel ?? undefined,
      oooEventId: recordId,
      sealNote: isTip ? input.seal.note ?? prior?.sealNote ?? null : prior?.sealNote ?? null,
      isSealTip: isTip,
      canDownload: prior?.canDownload,
      downloadFilename: prior?.downloadFilename,
      tipCadBlockedReason: prior?.tipCadBlockedReason,
      canOpenInCad: prior?.canOpenInCad,
      openInCadLabel: prior?.openInCadLabel,
    });
  }

  return out;
}

export function sealsToChronicleFrames(input: {
  projectId: string;
  seals: EchoSeal[];
  existingFrames?: PublicChronicleFrame[];
}): PublicChronicleFrame[] {
  const byRecord = new Map<string, PublicChronicleFrame>();
  for (const f of input.existingFrames ?? []) {
    const id = String(f.oooEventId || "").trim();
    if (id) byRecord.set(id, f);
  }

  const sorted = [...input.seals].sort((a, b) =>
    String(a.sealed_at).localeCompare(String(b.sealed_at)),
  );

  return sorted.map((seal, i) => {
    const tipId = String(seal.tip_record_id || "").trim();
    const prior = tipId ? byRecord.get(tipId) : undefined;
    const previewUrl =
      prior?.previewUrl ??
      (tipId ? viewportStudioPreviewApiUrl(input.projectId, tipId) : null);
    return {
      stateId: prior?.stateId ?? seal.id,
      label: seal.name || prior?.label || "Seal",
      previewUrl,
      previewKind: previewUrl ? ("image" as const) : ("none" as const),
      createdAt: seal.sealed_at,
      index: i + 1,
      filename: prior?.filename,
      ext: prior?.ext,
      fileKind: prior?.fileKind,
      isLatest: i === sorted.length - 1,
      eventKind: prior?.eventKind ?? "action",
      actorLabel: seal.actor ?? prior?.actorLabel ?? undefined,
      oooEventId: tipId || seal.id,
      sealNote: seal.note ?? prior?.sealNote ?? null,
      isSealTip: true,
      canDownload: prior?.canDownload,
      downloadFilename: prior?.downloadFilename,
      tipCadBlockedReason: prior?.tipCadBlockedReason,
      canOpenInCad: prior?.canOpenInCad,
      openInCadLabel: prior?.openInCadLabel,
    };
  });
}
