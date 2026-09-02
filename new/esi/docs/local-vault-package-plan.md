# Local vault package plan (v1)

Canonical plan for folder-linked vault checkout on disk (GitHub-shaped).
One cloud vault per project folder; many sheets per vault.

## On-disk layout

```
{project-folder}/
  .tv/                     # TEROS (TV = git + GOS). Cross-surface vault home.
    vault.json
    LAND.3dm.json
  .gos/                    # GOS geometry bind (Desk + CLI + Rhino)
    config.json
    HEAD
  .ooo/                    # legacy read-only compat
  LAND.3dm
```

## Commands (Rhino)

| Command | Hotkey | Role |
|---------|--------|------|
| **`Ooo`** | **Ctrl+Alt+O** | Create local folder + cloud vault + `.tv` / `.gos` (name is vault name, not sheet name) |
| **`OooConnect`** | **Ctrl+Alt+C** | Register this sheet; join existing `.tv` home (never mint a second vault for the same folder) |

## Implementation map

| Layer | File | Responsibility |
|-------|------|----------------|
| Client | `LocalVaultLayout.cs` | `.tv` / `.gos` / legacy `.ooo` paths |
| Client | `VaultHome.cs` | `.tv/vault.json` |
| Client | `GosBind.cs` | `.gos/config.json` |
| Client | `VaultAnchor.cs` | Per-file sidecar (write `.tv`, read `.ooo`) |
| Rhino | `OooCommand.cs` | `Ooo` / Ctrl+Alt+O |
| Rhino | `ConnectService.cs` | Eager home + GOS on connect |
| Rhino | `EchoHotkeys.cs` | Ctrl+Alt chord family |

## Manual QA

1. Folder with `A.3dm` → `OooConnect` → expect `.tv/vault.json`, `.tv/A.3dm.json`, `.gos/config.json`
2. Second sheet in same folder → same `vault_id`
3. Desktop file → `Ooo` → Save As into `Documents\Echo\<Name>\` → `OooConnect`
4. Legacy `.ooo/vault.json` still loads; next Connect also writes `.tv`

See also: `lib/teros/vocabulary.ts` (TEROS / TV).
