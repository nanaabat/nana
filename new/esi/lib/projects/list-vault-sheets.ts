/**
 * Vault desk sheet list: vault_sheets (Current) + GOS + OOO History.
 */

import { listGosMoments } from "@/lib/gos/moment-store";
import { listProjectChronicle } from "@/lib/db/public-chronicle";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { getVaultLinkByProjectId } from "@/lib/db/ooo-vault-links";
import { attachSheetChronicleCovers } from "@/lib/chronicle/vault-chronicle-depths";
import type { VaultSheetRecord } from "@/lib/db/vault-sheets";
import { listVaultSheetRecords } from "@/lib/db/vault-sheets";
import { getProjectTipCadPointer } from "@/lib/ooo/tip-cad-pointer";
import {
  buildVaultSheetRows,
  defaultSheetKeyForVault,
  ensureDefaultSheetHint,
  mergeSheetHintMaps,
  sheetHintsFromChronicleFrames,
  sheetHintsFromOooPayloads,
  type OooSheetHint,
} from "@/lib/projects/vault-sheet-infer";
import type { VaultSheetRow } from "@/lib/projects/vault-sheets";
import { sheetKindFromExt, sheetKindLabel, openHostFromSheetName, type SheetKind } from "@/lib/projects/vault-hub";
import { deriveSheetClaim } from "@/lib/projects/sheet-claim";
import { derivePullRequired } from "@/lib/projects/pull-first";
import { GOS_LANE_MAIN } from "@/lib/gos/types";

export type VaultSheetsSummary = {
  sheets: VaultSheetRow[];
  sheet_count: number;
  gos_moment_count: number;
  chronicle_frame_count: number;
  /** History exists (Chronicle or OOO) even when GOS Seal count is 0. */
  has_history: boolean;
  ooo_vault_id?: string | null;
};

function sheetKindFromVaultRecord(rec: VaultSheetRecord): { kind: SheetKind; kind_label: string } {
  if (rec.sheet_kind === "code") {
    return { kind: "other", kind_label: "Code" };
  }
  const kind = sheetKindFromExt(rec.sheet_key);
  return { kind, kind_label: sheetKindLabel(kind) };
}

function mergeVaultSheetRecords(
  inferred: VaultSheetRow[],
  records: Awaited<ReturnType<typeof listVaultSheetRecords>>
): VaultSheetRow[] {
  const byKey = new Map(inferred.map((r) => [r.sheet_key, r]));

  for (const rec of records) {
    const existing = byKey.get(rec.sheet_key);
    if (existing) {
      const vaultKind = sheetKindFromVaultRecord(rec);
      byKey.set(rec.sheet_key, {
        ...existing,
        current_seal_id: rec.current_seal_id ?? existing.current_seal_id,
        main_tip_id: rec.current_seal_id ?? existing.main_tip_id,
        current_git_commit: rec.current_git_commit,
        seal_engine: rec.seal_engine,
        kind: rec.sheet_kind === "code" ? vaultKind.kind : existing.kind,
        kind_label: rec.sheet_kind === "code" ? vaultKind.kind_label : existing.kind_label,
      });
      continue;
    }

    const { kind, kind_label } = sheetKindFromVaultRecord(rec);
    byKey.set(rec.sheet_key, {
      sheet_key: rec.sheet_key,
      ext: rec.sheet_key.includes(".") ? rec.sheet_key.slice(rec.sheet_key.lastIndexOf(".") + 1) : "",
      kind,
      kind_label,
      tool: rec.seal_engine === "git" ? "git" : null,
      open_host: openHostFromSheetName(rec.sheet_key),
      current_seal_id: rec.current_seal_id,
      main_tip_id: rec.current_seal_id,
      main_tip_label: null,
      main_tip_at: rec.current_set_at,
      main_actor_id: rec.current_set_by,
      current_git_commit: rec.current_git_commit,
      seal_engine: rec.seal_engine,
      lane_keys: [GOS_LANE_MAIN],
      claim: deriveSheetClaim({
        sheet_key: rec.sheet_key,
        lane_keys: [GOS_LANE_MAIN],
        main_actor_id: rec.current_set_by,
        claim_actor_id: null,
        claim_actor_label: null,
        claim_lane: null,
        claim_at: null,
      }),
      pull_required: false,
    });
  }

  return [...byKey.values()].sort((a, b) => a.sheet_key.localeCompare(b.sheet_key));
}

export async function listVaultSheetsForProject(input: {
  projectId: string;
  userId: string;
  title: string;
  slug: string;
}): Promise<VaultSheetsSummary> {
  const [gosMoments, chronicle, tip, sheetRecords] = await Promise.all([
    listGosMoments({ vaultId: input.projectId, limit: 500 }).catch(() => []),
    listProjectChronicle(input.projectId, { userId: input.userId, limit: 200 }),
    getProjectTipCadPointer(input.projectId).catch(() => null),
    listVaultSheetRecords(input.projectId).catch(() => []),
  ]);

  const frames = chronicle?.frames ?? [];
  const defaultKey = defaultSheetKeyForVault({
    title: input.title,
    slug: input.slug,
    tipFilename: tip?.filename ?? null,
  });

  let oooHints: Map<string, OooSheetHint> = sheetHintsFromChronicleFrames(frames);

  const admin = createSupabaseServiceRoleClient();
  if (admin) {
    const { data: events } = await admin
      .from("ooo_events")
      .select("payload, happened_at, change_unit_label, source_tool")
      .eq("project_id", input.projectId)
      .order("happened_at", { ascending: true })
      .limit(500);
    if (events?.length) {
      oooHints = mergeSheetHintMaps(oooHints, sheetHintsFromOooPayloads(events));
    }
  }

  oooHints = ensureDefaultSheetHint(frames, oooHints, defaultKey);

  const inferred = buildVaultSheetRows({ gosMoments, oooHints });
  const sheets = mergeVaultSheetRecords(inferred, sheetRecords);

  for (const row of sheets) {
    row.pull_required = derivePullRequired({
      main_tip_id: row.current_seal_id ?? row.main_tip_id,
      acked_tip_id: null,
    });
  }

  const link = await getVaultLinkByProjectId(input.projectId).catch(() => null);
  const withCovers = attachSheetChronicleCovers({
    sheets,
    frames,
    oooVaultId: link?.vault_id ?? null,
  });

  const chronicle_frame_count = frames.length;
  const has_history = chronicle_frame_count > 0 || oooHints.size > 0 || sheetRecords.length > 0;

  return {
    sheets: withCovers,
    sheet_count: withCovers.length,
    gos_moment_count: gosMoments.length,
    chronicle_frame_count,
    has_history,
    ooo_vault_id: link?.vault_id ?? null,
  };
}
