/**
 * Vault Chronicle: Sheets → Seals → Moments, plus Stills and Seal CAD surfaces.
 * Pure helpers so desk UI and tests stay aligned.
 * Keep this module client-safe (no node:crypto / next/headers imports).
 */

import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import type { VaultSheetRow } from "@/lib/projects/vault-sheets";
import type { EchoSeal } from "@/types/ooo-echo-seal";
import type { OooMoment } from "@/types/ooo-moment";

export type ChronicleDepth = "sheets" | "seals" | "moments";

/** Top-level Chronicle modes on the vault desk (URL `view=`). */
export type ChronicleViewMode = "sheets" | "seals" | "moments" | "stills" | "seal3d";

export const CHRONICLE_VIEW_MODES: readonly ChronicleViewMode[] = [
  "sheets",
  "seals",
  "moments",
  "stills",
  "seal3d",
] as const;

export type VaultSheetChronicleCard = VaultSheetRow & {
  cover_preview_url: string | null;
  seal_count: number;
  moment_count: number;
  ooo_vault_id: string | null;
};

export function normalizeChronicleViewMode(
  raw: string | null | undefined,
): ChronicleViewMode | null {
  const v = String(raw || "")
    .trim()
    .toLowerCase();
  if ((CHRONICLE_VIEW_MODES as readonly string[]).includes(v)) {
    return v as ChronicleViewMode;
  }
  if (v === "screenshots" || v === "shots") return "stills";
  if (v === "seal_cad" || v === "cad" || v === "3d") return "seal3d";
  return null;
}

/**
 * Resolve desk Chronicle mode from URL.
 * `depth=moments&seal=` (Open Seal drill) wins over bare `view=`.
 * Legacy depth-only URLs map to the matching view.
 */
export function resolveChronicleViewMode(input: {
  view?: string | null;
  depth?: string | null;
  sheet?: string | null;
  seal?: string | null;
}): ChronicleViewMode {
  const sheet = String(input.sheet || "").trim();
  const seal = String(input.seal || "").trim();
  const depth = String(input.depth || "")
    .trim()
    .toLowerCase();
  const fromView = normalizeChronicleViewMode(input.view);

  if (depth === "moments" && sheet && seal) return "moments";
  if (fromView) return fromView;
  if (depth === "moments") return "moments";
  if (depth === "seals" || (sheet && !depth)) return "seals";
  return "sheets";
}

export function chronicleViewModeLabel(mode: ChronicleViewMode): string {
  switch (mode) {
    case "sheets":
      return "Sheets";
    case "seals":
      return "Seals";
    case "moments":
      return "Moments";
    case "stills":
      return "Stills";
    case "seal3d":
      return "Seal CAD";
  }
}

/** All witness / studio stills synced from Dood (image or video preview). */
export function stillFrames(
  frames: PublicChronicleFrame[],
  sheetKey?: string | null,
): PublicChronicleFrame[] {
  const base = sheetKey?.trim() ? framesForSheet(frames, sheetKey) : frames;
  return base.filter(
    (f) => Boolean(f.previewUrl) && (f.previewKind === "image" || f.previewKind === "video"),
  );
}

/** All moments (full History). Optional sheet filter. */
export function momentFrames(
  frames: PublicChronicleFrame[],
  sheetKey?: string | null,
): PublicChronicleFrame[] {
  return sheetKey?.trim() ? framesForSheet(frames, sheetKey) : frames;
}

/** Seal tips for Seal CAD / Seals lane (sheet optional = vault-wide tips). */
export function sealTipFrames(
  frames: PublicChronicleFrame[],
  sheetKey?: string | null,
): PublicChronicleFrame[] {
  if (sheetKey?.trim()) return sealFramesForSheet(frames, sheetKey);
  const seals = frames.filter((f) => f.isSealTip);
  if (seals.length > 0) return seals;
  return frames.filter((f) => Boolean(f.sealNote?.trim())).slice(-12);
}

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

/** Public sheet key helper for Open Seal → Moments URL wiring. */
export function frameSheetKey(frame: PublicChronicleFrame): string | null {
  return sheetKeyOf(frame);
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
    const sheetName =
      prior?.filename ||
      prior?.downloadFilename ||
      String(seal.sheet_path || seal.sheet_id || "")
        .replace(/\\/g, "/")
        .split("/")
        .filter(Boolean)
        .pop() ||
      undefined;
    return {
      stateId: prior?.stateId ?? seal.id,
      label: seal.name || prior?.label || "Seal",
      previewUrl,
      previewKind: previewUrl ? ("image" as const) : ("none" as const),
      createdAt: seal.sealed_at,
      index: i + 1,
      filename: sheetName,
      ext: prior?.ext,
      fileKind: prior?.fileKind,
      isLatest: i === sorted.length - 1,
      eventKind: prior?.eventKind ?? "action",
      actorLabel: seal.actor ?? prior?.actorLabel ?? undefined,
      oooEventId: tipId || seal.id,
      sealNote: seal.note ?? prior?.sealNote ?? null,
      isSealTip: true,
      canDownload: prior?.canDownload,
      downloadFilename: prior?.downloadFilename ?? sheetName,
      tipCadBlockedReason: prior?.tipCadBlockedReason,
      canOpenInCad: prior?.canOpenInCad,
      openInCadLabel: prior?.openInCadLabel,
    };
  });
}
