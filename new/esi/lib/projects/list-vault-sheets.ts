/**
 * Vault desk sheet list: GOS Seals + OOO History moments on the same sheet_key.
 */

import { listGosMoments } from "@/lib/gos/moment-store";
import { listProjectChronicle } from "@/lib/db/public-chronicle";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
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

export type VaultSheetsSummary = {
  sheets: VaultSheetRow[];
  sheet_count: number;
  gos_moment_count: number;
  chronicle_frame_count: number;
  /** History exists (Chronicle or OOO) even when GOS Seal count is 0. */
  has_history: boolean;
};

export async function listVaultSheetsForProject(input: {
  projectId: string;
  userId: string;
  title: string;
  slug: string;
}): Promise<VaultSheetsSummary> {
  const [gosMoments, chronicle, tip] = await Promise.all([
    listGosMoments({ vaultId: input.projectId, limit: 500 }).catch(() => []),
    listProjectChronicle(input.projectId, { userId: input.userId, limit: 200 }),
    getProjectTipCadPointer(input.projectId).catch(() => null),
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

  const sheets = buildVaultSheetRows({ gosMoments, oooHints });
  const chronicle_frame_count = frames.length;
  const has_history = chronicle_frame_count > 0 || oooHints.size > 0;

  return {
    sheets,
    sheet_count: sheets.length,
    gos_moment_count: gosMoments.length,
    chronicle_frame_count,
    has_history,
  };
}
