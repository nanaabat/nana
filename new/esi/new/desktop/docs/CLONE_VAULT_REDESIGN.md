# Redesign: Clone vault (no Bind) — what each action does

Implemented model for Desk local folders. Kill Bind/Link as a user verb.

## Verbs (detailed)

| Action | What it does | What it does **not** do |
|--------|----------------|-------------------------|
| **Clone vault…** | Picks a folder (prefer empty). Writes `.ooo/vault.json` with **both** `esi_project_id` and `ooo_vault_id`, plus `.ooo/sheets.json`, README, `.gos` bind. Downloads all main tip sheets. | Does not Land CAD. Does not Bind-only without tips. Refuses folders already bound to another vault. |
| **Open vault folder…** | Picks a folder that already has `.ooo/vault.json` for **this** vault. Hydrates Desk path cache. Offers Pull afterward. | Does not download tips by itself. Refuses wrong-vault anchors. If no `vault.json`, offers Clone into that path. |
| **Pull vault** | Refreshes tip sheets from the cloud package. **sha equal** → skip. **differs** → keep local, then optional **Take cloud tip**. Locked/open in CAD → skip. Wrong vault id → refuse. | Not two-way sync. Does not Land. |
| **Seal** (composer) | GOS Seal one sheet + Chronicle stamp. Landable tip. | Never rebuilds canvas geometry. |
| **Seal dirty** | Batch Seal only sheets that are **new** or **sha ≠** last Pull snapshot in `.ooo/sheets.json`. | Does not re-Seal clean tips. Does not Land. |
| **Open Exact / Land** | Materializes tip bytes into CAD / folder. | Only explicit travel may change host geometry. |
| **Import folder** | MAP-1 publish of a local tree into Chronicle. | Opposite of Pull. Not a clone. |

## On-disk contract

```
MyVault/
  BAN.3dm
  README.md          # explains Clone / Open / Pull / Seal / Open Exact
  .ooo/
    vault.json       # esi_project_id + ooo_vault_id (+ legacy vault_id)
    sheets.json      # tip snapshot with sha256 for dirty Seal / Pull
    <file>.json      # Rhino sidecars as needed
  .gos/              # local history bind keyed to ESI project id
```

Forever: **flat** tip files; `sheet_key` = relative path.

## Why Bind was removed

Bind only stored a path (often + `.gos`) and left users thinking they had the vault without tip files. Clone is the GitHub-like verb: empty folder → tips + anchors.

## Code entry points

- `handleCloneVault`, `handleOpenVaultFolder`, `chooseCloneOrOpenVaultFolder`
- `handleGosPullVault` (sha + Take cloud)
- `handleGosSealVault` (dirty filter)
- `writeVaultPackageBind`, `safeWriteVaultSheetFile`
- UI: setup dialog, empty states, composer actions `btnCloneVault` / `btnOpenVaultFolder` / `btnGosPullVault` / `btnGosSealVault`

## Acceptance

- No Bind in primary UI.
- Clone empty dest → tips + both ids.
- Open wrong vault → refused.
- Pull: sha skip, Take cloud, locked skip.
- Seal dirty only; Seal never moves geometry.
