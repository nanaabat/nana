# GOS local folder (`.gos` owns history)

**Stance:** The linked local folder is the working tree. **`.gos/` owns local history** (refs, moment cache, working index), like `.git` owns Git history. Esi/GOS pool is the **remote** piece store + collab ACL, not the only place history lives on the machine.

## Layout

```
project-folder/                 ← working tree (CAD sheets)
  tower.3dm
  site.dwg
  .gos/
    config.json                 ← vault_id, web_origin
    refs/sheets/<key>/main      ← tip moment_id per lane
    moments/<moment_id>.json    ← cached moment + manifest summary
    index/working.json          ← last Seal/Land fingerprint per sheet
    objects/                    ← optional local piece cache (later)
```

`sheet_key` ≈ relative path under the working tree.

## Cheap `gos status` (required)

Status must **not** re-hash multi‑GB CAD files by default.

| Signal | Cost | Meaning |
|--------|------|---------|
| `size` + `mtime_ms` vs `index/working.json` | Cheap | Clean if both match |
| Missing file / new file | Cheap | deleted / untracked |
| `gos status --verify` | Expensive | Re-hash only when user asks |

Rules:

1. Default status reads **only** `.gos/index/working.json` + filesystem stat.  
2. No network.  
3. No full-file hash unless `--verify` or an explicit Seal path that needs a new fingerprint.  
4. Dirty = size or mtime changed since last Seal/Land recorded in the index.

## Who owns what

| Concern | Owner |
|---------|--------|
| Tip refs, local moment cache, working fingerprints | **`.gos/`** |
| Piece bytes for collab / backup | Esi GOS pool (remote) |
| Open/edit CAD | Working tree files |
| ACL / pay | Esi vault |

After Seal or Pull, CLI **must** update: ref tip, moment cache, working index entry (size, mtime, `file_blob_hash`, `moment_id`, `lane_key`).

## Commands

- `gos init --vault <id>` → create `.gos` skeleton  
- `gos status` → cheap clean/dirty/missing/(optional untracked)  
- `gos status --verify` → hash dirty or all known sheets  
- `gos seal` / `gos pull` → write history into `.gos`  
- `gos log` → prefer local `moments/` + refs; fall back to network if sparse  

## Non-goals

- Making `.gos` a second full remote clone of every pool byte on day one  
- Line-based git status hunks for CAD binaries  
