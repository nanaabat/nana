# Redesign: local folder ↔ vault — all entry ways

Clone is only **one** direction (vault exists → empty folder). You also need **folder-first** paths (folder exists → attach or create vault). That is what `gos init` is for on the CLI.

## The gap you named

Today’s Desk Clone flow:

1. Create vault on Esi  
2. Clone vault… into an empty folder  

That fails the real case: **I already have `BAN/` on disk and want it connected to a vault named BAN** (or create that vault from the folder).

## All ways in (product map)

```
                    ┌─────────────────────────┐
                    │  Cloud vault identity   │
                    │  (ESI project + Core)   │
                    └───────────┬─────────────┘
                                │
     vault-first                │                folder-first
     ───────────                │                ────────────
                                │
  A. Create vault               │         D. Connect folder → existing vault
     then Clone into            │            (gos init style: write anchors,
     empty folder               │             keep files, optional Pull)
                                │
  B. Open vault folder          │         E. Create vault from folder name
     (anchors already           │            then Connect + optional first
      on disk)                  │            Seal dirty / Import
                                │
  C. Open Exact /               │         F. Import folder (MAP-1)
     OooConnect on one          │            publish tree into Chronicle
     tip file                   │            (different product path)
```

| Way | Starting point | What happens | Closest CLI |
|-----|----------------|--------------|-------------|
| **A. Clone vault…** | Vault exists; folder empty | Download tips + write `.ooo/vault.json` + `.gos` | `gos clone --vault <id>` |
| **B. Open vault folder…** | Vault exists; folder already cloned | Hydrate Desk from disk anchors; optional Pull | (Desk only; folder already has `.ooo`/`.gos`) |
| **C. Open Exact / OooConnect** | One tip file | Sidecar / Land into CAD; may not set full vault home | Rhino OooConnect |
| **D. Connect folder → vault** | Folder has files; vault exists (same name or pick) | Write anchors only; keep files; optional Pull (merge policy) | `gos init --vault <id>` |
| **E. Create vault from folder** | Folder has files; no vault yet | Create vault titled from folder name → Connect (D) → optional Seal dirty | Create project API + `gos init` |
| **F. Import folder** | Folder has files; vault exists | Stage/MAP-1 publish into Chronicle (not a working-tree clone) | Desk Import (entitlement) |

**A + B ship today.** **D + E are the missing folder-first pair.** F already exists but is easy to confuse with Connect.

## What each missing verb must do

### D. Connect folder to vault (`gos init` on Desk)

**User:** “I have `~/BAN` with `.3dm` files. Vault BAN already exists.”

1. User opens vault BAN (or picks it by name/search).  
2. **Connect folder…** (not Clone): pick `~/BAN`.  
3. Desk writes `.ooo/vault.json` (both ids) + `.gos/config.json`.  
4. Does **not** overwrite existing tip files.  
5. Optional: Pull with conflict policy (sha skip / Take cloud).  
6. Optional: Seal dirty to publish local-only sheets.

Refuse if folder’s `.ooo/vault.json` points at a **different** vault.

Same-name rule: if the user is on vault BAN and the folder is named BAN, preselect that vault; still confirm id match (names are not unique).

### E. Create vault from folder

**User:** “I have `~/BAN` and no vault yet.”

1. **New vault from folder…** → pick `~/BAN`.  
2. Create ESI project titled `BAN` (folder basename).  
3. Run Connect (D) into that folder.  
4. Offer **Seal dirty** so cloud gets the first tips (or Import if they want MAP rearrange).

Never auto-Land. Never silent sync.

### Why not call it Bind again

Bind failed because it sounded like Clone but only stored a path.  
**Connect folder** must say in UI:

> Writes vault anchors into this folder. Keeps your files. Does not download tips unless you Pull.

## CLI parity (already there)

```bash
# Vault-first clone (empty dir)
gos clone --vault <esi_or_gos_vault_id> [--dir ./BAN]

# Folder-first attach (cwd already has files)
cd ~/BAN
gos init --vault <id>

# Then
gos pull --vault          # refresh tips
gos seal --vault          # seal dirty/untracked
gos status                # cheap dirty check
```

`ooo init` only writes a blank `.ooo/config.json` (vault.id null) — not enough alone; Desk Connect / `gos init --vault` is the real attach.

## Desk UI sketch (next build)

When vault is open and **no** local folder:

- **Clone vault…** — empty folder + download tips *(have)*  
- **Connect folder…** — existing folder + write anchors, keep files *(add)*  
- **Open vault folder…** — folder already has this vault’s anchors *(have)*  

From File / empty home (no vault selected):

- **New vault from folder…** — create vault named like folder + Connect *(add)*  
- **Import folder…** — MAP publish into a chosen vault *(have; keep labeled as publish)*  

## Conflict with Clone

| | Clone | Connect |
|-|-------|---------|
| Folder | Prefer empty | Expect files |
| Tips | Download | Keep local; Pull optional |
| Anchors | Write | Write |
| Wrong vault | Refuse | Refuse |

## Implementation order (when you say build)

1. **Connect folder…** on vault setup / empty state (`gos init` Desk equivalent).  
2. Same-name helper: if folder basename matches open vault title, confirm attach.  
3. **New vault from folder…** (create project + Connect + offer Seal dirty).  
4. Help copy: four doors — Clone / Connect / Open / Create-from-folder.  
5. Keep Import clearly “publish tree,” not Connect.

## Non-goals

- Auto-create vault on every folder open  
- Match by name alone without id confirm  
- Calling Connect “Bind” again  
- Auto-Land after Connect or Seal
