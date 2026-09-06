/**
 * Vault Sheets list derived from GOS moments (one row per sheet_key).
 */

import type { GosMoment } from "@/lib/gos/types";
import { GOS_LANE_MAIN } from "@/lib/gos/types";
import {
  openHostFromSheetName,
  sheetKindFromExt,
  sheetKindLabel,
  type OpenHost,
  type SheetKind,
} from "@/lib/projects/vault-hub";
import type { GosCollabStamp } from "@/lib/gos/collab-seal";
import { deriveSheetClaim, type SheetClaimView } from "@/lib/projects/sheet-claim";
import { derivePullRequired } from "@/lib/projects/pull-first";

export type VaultSheetRow = {
  sheet_key: string;
  ext: string;
  kind: SheetKind;
  kind_label: string;
  tool: string | null;
  open_host: OpenHost;
  /** Explicit Current seal (vault_sheets). Falls back to main_tip_id when unset. */
  current_seal_id: string | null;
  main_tip_id: string | null;
  main_tip_label: string | null;
  main_tip_at: string | null;
  main_actor_id: string | null;
  /** Code sheet: git commit SHA when seal_engine is git. */
  current_git_commit: string | null;
  seal_engine: "gos" | "git" | "ooo" | null;
  lane_keys: string[];
  claim: SheetClaimView;
  pull_required: boolean;
  open_pinups?: number;
  /** Latest Seal studio still (or witness) for vault Chronicle sheet cards. */
  cover_preview_url?: string | null;
  seal_count?: number;
  moment_count?: number;
  ooo_vault_id?: string | null;
};

function collabOf(m: GosMoment): GosCollabStamp | null {
  const extra = m.manifest as GosMoment["manifest"] & { collab?: GosCollabStamp };
  return extra?.collab?.schema === "gos_collab_v1" ? extra.collab : null;
}

export function summarizeVaultSheets(
  moments: GosMoment[],
  opts?: { pullAcks?: Record<string, string> }
): VaultSheetRow[] {
  const bySheet = new Map<string, GosMoment[]>();
  for (const m of moments) {
    const key = String(m.sheet_key || "").trim();
    if (!key) continue;
    const list = bySheet.get(key) || [];
    list.push(m);
    bySheet.set(key, list);
  }
  const rows: VaultSheetRow[] = [];
  for (const [sheet_key, list] of bySheet) {
    const sorted = [...list].sort((a, b) => b.created_at.localeCompare(a.created_at));
    const main = sorted.find((m) => m.lane_key === GOS_LANE_MAIN) || null;
    const latestLane = sorted.find((m) => m.lane_key !== GOS_LANE_MAIN) || null;
    const latest = sorted[0];
    const stamp = collabOf(main || latest);
    const tool =
      stamp?.tool ||
      (latest.manifest && "host_tool" in latest.manifest ? String(latest.manifest.host_tool || "") : null);
    const ext = sheet_key.includes(".") ? sheet_key.slice(sheet_key.lastIndexOf(".") + 1).toLowerCase() : "";
    const kind = sheetKindFromExt(sheet_key);
    const lanes = [...new Set(list.map((m) => m.lane_key))];
    const claim = deriveSheetClaim({
      sheet_key,
      lane_keys: lanes,
      main_actor_id: main?.created_by ?? null,
      claim_actor_id: latestLane?.created_by ?? null,
      claim_actor_label: latestLane?.created_by ? latestLane.created_by.slice(0, 8) : null,
      claim_lane: latestLane?.lane_key ?? null,
      claim_at: latestLane?.created_at ?? null,
    });
    const acked = opts?.pullAcks?.[sheet_key] ?? null;
    rows.push({
      sheet_key,
      ext,
      kind,
      kind_label: sheetKindLabel(kind),
      tool: tool || null,
      open_host: openHostFromSheetName(sheet_key, tool),
      current_seal_id: main?.id ?? null,
      main_tip_id: main?.id ?? null,
      main_tip_label: main?.label ?? null,
      main_tip_at: main?.created_at ?? null,
      main_actor_id: main?.created_by ?? null,
      current_git_commit: null,
      seal_engine: "gos",
      lane_keys: lanes,
      claim,
      pull_required: derivePullRequired({
        main_tip_id: main?.id ?? null,
        acked_tip_id: acked,
      }),
    });
  }
  rows.sort((a, b) => a.sheet_key.localeCompare(b.sheet_key));
  return rows;
}
