# Redesign: local folder ↔ vault — all entry ways

Desk model after Connect + New-from-folder: Clone / Connect / Open / Create-from-folder / Import.

## Verbs

| Action | Starting point | What it does | Does not |
|--------|----------------|--------------|----------|
| **Clone vault…** | Vault exists; prefer empty folder | Download tips + write `.ooo/vault.json` (both ids) + `.gos` | Land CAD; Bind-only without tips |
| **Connect folder…** | Vault exists; folder has files | `gos init` on Desk: write anchors; **keep files**; optional Pull / Seal dirty | Download/overwrite tips unless you Pull |
| **Open vault folder…** | Folder already cloned for this vault | Hydrate Desk from disk anchors; optional Pull | Attach a bare folder with no `.ooo` (offers Clone/Connect) |
| **New vault from folder…** | Folder only | Create ESI vault titled like folder → Connect → offer Seal dirty | Auto-Land; match by name alone without id |
| **Pull vault** | Folder connected | sha skip; keep local on conflict; optional Take cloud | Two-way sync; Land |
| **Seal / Seal dirty** | Folder connected | Publish Landable tip(s); dirty = new/changed vs last Pull | Rebuild geometry |
| **Import folder** | Folder + vault | MAP-1 publish tree into Chronicle | Working-tree Connect |

## Same-name case

Folder `BAN/` + vault titled BAN → **Connect folder** (not Clone). Desk notes the name match, still confirms by vault id. Wrong-vault `.ooo/vault.json` is refused.

## CLI cousins

```bash
gos clone --vault <id> [--dir ./BAN]   # Clone
cd ~/BAN && gos init --vault <id>      # Connect
gos pull --vault
gos seal --vault
```

## UI entry points

- Vault setup / empty map / quick setup: Clone · Connect · Open
- Composer actions: Clone · Connect · Open · Seal dirty · Pull
- File menu: New vault… · **New vault from folder…** · Clone / connect / open folder…
- Welcome home: **From folder** → New vault from folder

## Code

- `handleConnectFolder`, `handleNewVaultFromFolder`, `chooseCloneOrOpenVaultFolder` (prompt: clone / connect / open)
- `handleCloneVault`, `handleOpenVaultFolder`, `handleGosPullVault`, `handleGosSealVault`
