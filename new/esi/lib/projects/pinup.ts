/**
 * Pinup = studio pin-up of a lane (not a GitHub pull request).
 * Engine may keep pull_requests rows. Product copy is Pinup / Fold / Critique.
 */

import { sheetKindFromExt } from "@/lib/projects/vault-hub";

export type PinupStatus = "open" | "changes_requested" | "folded" | "closed" | "approved";

export const PINUP_DESC_PREFIX = "PINUP_V1:";

export type PinupMeta = {
  sheet_key: string;
  source_moment_id: string;
  target_moment_id: string | null;
  source_lane_key: string;
  target_lane_key: string;
  seal_label?: string | null;
};

export function encodePinupBranch(sheetKey: string, laneKey: string): string {
  const sheet = String(sheetKey || "").trim();
  const lane = String(laneKey || "main").trim() || "main";
  return `sheet:${sheet}:${lane}`;
}

export function parsePinupBranch(branch: string | null | undefined): { sheet_key: string; lane_key: string } | null {
  const raw = String(branch || "").trim();
  if (!raw.startsWith("sheet:")) return null;
  const rest = raw.slice("sheet:".length);
  const i = rest.lastIndexOf(":");
  if (i <= 0) return null;
  const sheet_key = rest.slice(0, i).trim();
  const lane_key = rest.slice(i + 1).trim();
  if (!sheet_key || !lane_key) return null;
  return { sheet_key, lane_key };
}

export function encodePinupDescription(meta: PinupMeta, note?: string | null): string {
  const body = note ? `${note.trim()}\n` : "";
  return `${body}${PINUP_DESC_PREFIX}${JSON.stringify(meta)}`;
}

export function parsePinupDescription(description: string | null | undefined): PinupMeta | null {
  const raw = String(description || "");
  const i = raw.lastIndexOf(PINUP_DESC_PREFIX);
  if (i < 0) return null;
  try {
    const parsed = JSON.parse(raw.slice(i + PINUP_DESC_PREFIX.length)) as PinupMeta;
    if (!parsed?.sheet_key || !parsed?.source_moment_id) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function pinupIsStale(params: {
  target_moment_id: string | null | undefined;
  current_main_moment_id: string | null | undefined;
}): boolean {
  const target = String(params.target_moment_id || "").trim();
  const current = String(params.current_main_moment_id || "").trim();
  if (!target || !current) return false;
  return target !== current;
}

export function pinupApprovalsStale(params: {
  reviewed_source_head: string | null | undefined;
  current_source_head: string | null | undefined;
}): boolean {
  const a = String(params.reviewed_source_head || "").trim();
  const b = String(params.current_source_head || "").trim();
  if (!a || !b) return false;
  return a !== b;
}

export function findOpenPinupForSheetLane<T extends { status: string; source_branch: string }>(
  pinups: T[],
  sheetKey: string,
  laneKey: string
): T | null {
  const want = encodePinupBranch(sheetKey, laneKey);
  return (
    pinups.find((p) => {
      const st = String(p.status || "");
      const openish = st === "open" || st === "changes_requested" || st === "approved";
      return openish && p.source_branch === want;
    }) ?? null
  );
}

export function namedSealRequired(label: string | null | undefined): boolean {
  return String(label || "").trim().length > 0;
}

export function foldHumanRequired(sheetKey: string): boolean {
  const kind = sheetKindFromExt(sheetKey);
  return kind === "model_3d" || kind === "drawings";
}

export function foldCopy(sheetKey: string): { needs_host: boolean; host: "rhino" | "file"; message: string } {
  if (foldHumanRequired(sheetKey)) {
    return {
      needs_host: true,
      host: "rhino",
      message: "Fold in Rhino (Marriage / Zip), then main updates for this sheet. Teammates Pull the new tip.",
    };
  }
  return {
    needs_host: false,
    host: "file",
    message: "Make this file the main tip of this sheet. Teammates get it on next Pull. Open it in the native app yourself.",
  };
}

export const PINUP_NEW_SEAL_LOOK_AGAIN = "New Seal on this Office Hours. Critics should look again.";

export function pinupHumanNote(description: string | null | undefined): string | null {
  const raw = String(description || "");
  const i = raw.lastIndexOf(PINUP_DESC_PREFIX);
  if (i < 0) return raw.trim() || null;
  const note = raw.slice(0, i).trim();
  return note || null;
}

export function pinupStatusLabel(status: string): string {
  switch (String(status || "")) {
    case "merged":
    case "folded":
      return "Folded";
    case "changes_requested":
      return "Changes requested";
    case "approved":
      return "Approved";
    case "closed":
      return "Closed";
    default:
      return "Open";
  }
}

export function pinupAgeCopy(iso: string | null | undefined, nowMs = Date.now()): string {
  const t = Date.parse(String(iso || ""));
  if (!Number.isFinite(t)) return "";
  const sec = Math.max(0, Math.floor((nowMs - t) / 1000));
  if (sec < 60) return "just now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 48) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  return `${day}d ago`;
}

export function pinupListLine(p: {
  title: string;
  source_lane_key?: string | null;
  target_lane_key?: string | null;
  status: string;
  critic_count?: number;
  created_at?: string;
  stale?: boolean;
}): string {
  const lane = `${p.source_lane_key || "lane"} → ${p.target_lane_key || "main"}`;
  const critics = typeof p.critic_count === "number" ? ` · ${p.critic_count} critiques` : "";
  const age = pinupAgeCopy(p.created_at);
  const stale = p.stale ? " · Main moved" : "";
  return `${p.title} · ${lane} · ${pinupStatusLabel(p.status)}${critics}${age ? ` · ${age}` : ""}${stale}`;
}

export function foldButtonCopy(sheetKey: string): { primary: string; secondary: string } {
  if (foldHumanRequired(sheetKey)) {
    return {
      primary: "Fold in Rhino / Desk Zip",
      secondary: "Host Zip required",
    };
  }
  return {
    primary: "Fold to main",
    secondary: "Accept file as main (no plugin)",
  };
}
