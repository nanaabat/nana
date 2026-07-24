# Local folders and vaults (GitHub-like model)

Planning note for a follow-on pass. Desk already binds one local folder per vault; this doc names the target mental model so Seal / Land / Pull stay aligned with OOO laws.

## Mapping

| GitHub | Desk / ESI today | Target direction |
|--------|------------------|------------------|
| Local clone | Linked folder via `LS_VAULT_FOLDER_PATHS` + `.ooo/config.json` | Files on disk stay the working source of truth |
| Remote repo | Vault / project on ESI + OOO Core | Vault stays the cloud identity |
| Commit | GOS Seal + Chronicle stamp | Seal = Landable tip (ooo-laws Law 3 / 4; seal-land-identity) |
| Push | Seal uploads content-addressed pieces | Seal publishes; no silent two-way sync |
| Pull / checkout | GOS Pull moment, Pull vault, Open Exact | Explicit Land / Pull into the linked folder |
| Branches | `.ooo/config.json` `working_branch` | Align with StayOnMain / BranchExplore; never auto-Land |

## Design constraints (later implementation)

1. Bind **one root folder per vault**. Relative paths become Seal `sheetKey` values.
2. Lanes (model / drawings / presentation / other) are folder layout or metadata, not a second sync root.
3. Seal never rebuilds canvas geometry. Land / Open Exact is the only path that materializes tip bytes into CAD or the linked folder.
4. Open Exact may write into the linked folder without requiring Bind first (Desk main process already supports this edge case).
5. No background bidirectional sync. Status UX should show: linked path, dirty / untracked sheets, last Seal, and Pull vault.

## Suggested next deliverables

- ADR or Desk section expanding this table into bind / status / conflict UX.
- Vault setup polish: Bind folder, linked-path status strip, dirty sheet list before Seal vault.
- Explicit copy that Desk is not a Git clone: Seal publishes; Pull / Open Exact retrieves.

## Related code

- `src/renderer/renderer.js`: `LS_VAULT_FOLDER_PATHS`, GOS Seal / Pull / Seal vault
- `src/main/main.js`: folder bind, `.ooo/config.json`, Open Exact write helpers
- `ooo/.cursor/rules/seal-land-identity.mdc`, `ooo/docs/ooo-laws.md`
