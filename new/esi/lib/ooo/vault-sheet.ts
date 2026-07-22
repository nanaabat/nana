/**
 * Canonical Vault / Sheet model for Esi web + desktop copy.
 * Mirror of ooo/docs/echo-sheet-model.md and ADR-016.
 *
 * Core project_id == vault_id == Rhino DocumentSession.ProjectId
 * Esi projects.id links via ooo_vault_links.esi_project_id
 * Sheet == one CAD file (filename); vault title is display-only
 */

export const VAULT_SHEET_MODEL = {
  vault:
    "A vault is the project memory container (many sheets). Rename changes the display title only.",
  sheet:
    "A sheet is one CAD file under a vault (sheet name = filename). Bind on open or save.",
  vaultHome:
    "An optional linked folder (.ooo/vault.json) helps local sheets inherit the vault. The folder is not the vault.",
  knife: "Knife opens another sheet in the same vault (new Rhino window).",
  fork: "Fork copies history into a new vault.",
  seal: "Seal names a tip on the active sheet.",
} as const;

/** Short ledes for History / Chronicle empty and list states. */
export const VAULT_SHEET_COPY = {
  historyIntro:
    "Each vault holds many sheets (CAD files). Scrub History on web and in Rhino; Seal tips on a sheet.",
  historyEmpty:
    "No vaults yet. Create a vault, then OooConnect in Rhino and bind a sheet (or Link a folder for local sheets).",
  historyMetaAwaiting: "Awaiting first sheet sync from Rhino",
  historyMetaSheets: (n: number) =>
    n === 1 ? "1 sheet moment on OOO" : `${n} sheet moments on OOO`,
  studioCockpitLede:
    "Each vault holds many sheets. Connect in Rhino, Seal on a sheet, scrub the same History on web.",
  connectPathHint: "OooConnect binds this sheet to a vault (optional Link folder for local sheets)",
  sheetFilterAll: "All sheets",
  untitledVault: "Untitled vault",
  untitledSheet: "Untitled sheet",
} as const;
