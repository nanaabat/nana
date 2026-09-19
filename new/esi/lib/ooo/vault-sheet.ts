/**
 * Canonical Vault / Sheet model for Esi web + desktop copy.
 *
 * @see docs/vault-core-model.md
 * @see lib/vault/core-model.ts
 *
 * Canonical vault_id: ooo_vault_links.vault_id (Core / Rhino / Desk).
 * Web projects.id is internal FK.
 */

import { SEAL_IMMUTABILITY, VAULT_OBJECTS } from "@/lib/vault/core-model";

export const VAULT_SHEET_MODEL = {
  vault: VAULT_OBJECTS.vault.definition,
  sheet: VAULT_OBJECTS.sheet.definition,
  vaultHome:
    "An optional linked folder (.tv/vault.json) helps local sheets inherit the vault. The folder is not the vault.",
  knife: "Knife opens another sheet in the same vault (new Rhino window).",
  fork: "Fork copies history into a new vault.",
  seal: SEAL_IMMUTABILITY.definition,
  moment: VAULT_OBJECTS.moment.definition,
} as const;

/** Short ledes for History / Chronicle empty and list states. */
export const VAULT_SHEET_COPY = {
  historyIntro:
    "Each vault holds many sheets. Scrub Chronicle on web and in Rhino; Seal remembered states on a sheet.",
  historyEmpty:
    "No vaults yet. Create a vault, then Connect in Dood (dc) and bind a sheet (or Link a folder for local sheets).",
  historyMetaAwaiting: "Awaiting first sheet sync from Rhino",
  historyMetaSheets: (n: number) =>
    n === 1 ? "1 sheet on this vault" : `${n} sheets on this vault`,
  studioCockpitLede:
    "Each vault holds many sheets. Connect in Rhino, Seal on a sheet, scrub the same Chronicle on web.",
  connectPathHint: "DoodConnect binds this sheet to a vault (optional Link folder for local sheets)",
  sheetFilterAll: "All sheets",
  untitledVault: "Untitled vault",
  untitledSheet: "Untitled sheet",
} as const;
