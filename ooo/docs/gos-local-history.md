# GOS local history (`.gos`)

**Rule:** `.gos` owns **local history**. `gos status` is **cheap**.

**Sheet vs vault:** a **sheet** is one CAD file. Sheets live in a **vault**. The linked folder is the vault working tree (many sheets). Seal/pull stay sheet-level; vault pull/seal batch those sheets.

## Layout (vault working tree = linked folder)

```
project-folder/                 ← working tree (CAD sheets)
  tower.3dm
  site.dwg
  .gos/
    config.json                 ← vault_id, web_origin
    HEAD                        ← current tip lane focus
    refs/tips/<lane>/<sheet>.json
    moments/<moment_id>.json    ← local moment records
    index/status.json           ← cheap status baseline (size + mtime + tip hash)
    objects/                    ← optional piece cache (later)
```

## Ownership split

| Concern | Owner |
|---------|--------|
| Tip refs, local moments, status index | **`.gos` (local)** |
| Shared CAS pieces for collab / remote pull | **Esi GOS pool** |
| Working CAD files | **Folder on disk** |

Remote is for sync and multi-machine. Status and log default to **local `.gos`**. Use `gos log --remote` to refresh from Esi.

## Cheap `gos status`

1. Read `.gos/index/status.json` + tip refs (no network).  
2. Walk working tree (skip `.gos`, `.ooo`, `.git`).  
3. Compare **size + mtime** to index.  
4. Emit `clean` | `modified` | `untracked` | `missing`.  
5. **Do not** full-hash sheets unless `gos status --hash` (or Seal).

This keeps status fast on multi-GB CAD folders.

## Commands

```bash
gos clone --vault <id> [--dir ./my-project]   # new working tree + pull all tip sheets
gos init --vault <id>
gos status                 # cheap vault status (working tree vs tips)
gos status --hash          # verify content (slow on huge sheets)
gos seal ./tower.3dm       # one sheet (push pieces + moment)
gos seal --vault           # Seal all dirty/untracked sheets (batch sheet Seals)
gos pull --sheet-key tower.3dm
gos pull --vault           # Pull all main tip sheets into folder
gos log                    # local .gos moments
gos log --remote           # fetch Esi moments into .gos
```

Desk: link a folder to a vault (writes the same `.gos/config.json`), then **Pull vault** / **Seal vault**.

## Mapping (Git-like ops → GOS)

| You want | GOS |
|----------|-----|
| Working tree = folder of files | Linked / cloned folder of **sheets** |
| Clone | `gos clone --vault …` |
| Sync remote (push) | `gos seal` / `gos seal --vault` (pieces + moments) |
| Sync remote (pull) | `gos pull` / `gos pull --vault` |
| Parallel work | **Lanes** (not Git branches; no auto-merge) |
| CAS unit | **Piece** by hash (kinds include geometry; API field still `blob_hash`) |

## Vault mode (folder-connected)

| Action | Behavior |
|--------|----------|
| Status | Cheap per-sheet dirty check vs `.gos` tips |
| Pull vault | `GET /api/gos/tips` → materialize each tip into linked folder |
| Seal vault | Batch **sheet** Seals for dirty/untracked files (not one vault blob) |

Vault checkpoint (one moment pointing at many sheet tips) is optional later.
