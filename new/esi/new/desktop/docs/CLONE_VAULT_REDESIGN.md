# Redesign: Clone vault (no Bind)

Plan only. Do not build until this doc is accepted.

## Product decision (locked)

**Kill Bind / Link folder as a user verb.**

| Verb | Meaning |
|------|---------|
| **Clone vault…** | Pick or create an **empty** folder. Write one bind contract. Download all main tip sheets. |
| **Open vault folder…** | Pick a folder that already belongs to this vault (anchors on disk). Hydrate Desk from disk. Optionally Pull. |
| **Pull vault** | Refresh tips with real conflict policy. |
| **Seal** / **Seal dirty** | Publish Landable tip(s). Never Lands geometry. |
| **Open Exact** / **Land** | Only path that materializes tip into CAD. |

No silent two-way sync. No auto-Land. No separate Bind step.

```
Open vault on Desk
        │
        ▼
 Local folder known?
   │            │
  No           Yes
   │            │
   ▼            ▼
Clone vault    Status strip
or Open        (path · dirty · last Seal · last Pull)
vault folder        │
   │                ├── Pull vault
   └───────────────►├── Seal / Seal dirty
                    └── Open Exact / Land
```

---

## What is not working

| Symptom | Why it fails |
|---------|----------------|
| User "binds" and thinks they have the vault | **Bind only stores a path** (and often `.gos`). Tip sheets are **not** downloaded. |
| Same story, three anchors | `.ooo/config.json`, `.ooo/vault.json` + Rhino sidecars, `.gos/config.json` use **different vault id families** (ESI UUID vs Core `proj_…`). Download vault and OOO Connect Bind disagree on `vault.id`. |
| Desk forgets the folder | Path lives in **renderer localStorage**. Disk anchors can remain while UI says not linked. |
| Pull "keeps newer local" | Safe write **skips any existing non-empty file**. No sha/mtime. No **Take cloud tip**. |
| Seal vault floods the cloud | Seals **every scanned file**, not dirty/untracked, even though gos-cli status exists. |
| Docs vs disk layout | Older plan: `sheets/BAN.3dm`. Ship: **flat** tip files. Composer lanes ≠ map lanes ≠ GOS `main`. |
| Open Exact without a vault home | Writes to Downloads. Fine for Fork laptop B; weak "one working tree" unless status says where the file landed. |
| "Folder" means two opposite things | **Import** publishes a local tree. **Pull** retrieves cloud tips. |
| Web Download vault ≠ Desk clone | Browser tip blobs only; full folder clone is Desk-shaped. |

### Code / doc evidence

- Desk: `new/esi/new/desktop/src/renderer/renderer.js` (`handleDownloadVault`, `handleGosPullVault`, `handleGosSealVault`, `LS_VAULT_FOLDER_PATHS`)
- Main: `new/esi/new/desktop/src/main/main.js` (bind, safe write)
- Package: `new/esi/lib/ooo/vault-package.ts`, `vault-bind.ts`
- Prior plans: `ooo/docs/vault-folder-sync-plan.md`, `new/esi/new/desktop/docs/VAULT_LOCAL_FOLDERS.md`, ADR-012
- Laws: Seal ≠ Land; never auto-Land (`seal-land-identity`, ooo-laws)

---

## Redesign (target)

### One bind contract (on disk after Clone / Open)

```
MyVault/
  BAN.3dm
  DETAIL.3dm
  README.md
  .ooo/
    vault.json      # esi_project_id + ooo_vault_id + title + endpoint
    sheets.json     # sheet_key, filename, tip ids, sha256
    <file>.json     # Rhino OooConnect sidecars as needed
  .gos/             # optional local history keyed to esi_project_id
```

**Forever rules**

1. **Flat tip files** at folder root. Abandon `sheets/` plan language. `sheet_key` = relative path.
2. **Both ids** in `.ooo/vault.json`. Never a naked ambiguous `vault.id`.
3. Disk anchors are truth. localStorage is cache only.
4. **Open vault folder** refuses if anchors point at a different vault.

### Pull policy

| Case | Behavior |
|------|----------|
| Cloud tip missing locally | Write file |
| Local sha == cloud sha | Skip |
| Local differs | Keep local; list in status; **Take cloud tip** to overwrite |
| File locked / open in CAD | Skip + reason |
| Folder vault id ≠ open vault | Refuse entire Pull |

### Status strip (always when vault open)

- Path, or **No local folder · Clone vault…**
- State: Cloned · Needs Pull · Dirty N · Untracked N
- Last Seal · Last Pull
- Actions: Clone / Open folder / Pull / Seal dirty

### Empty vault

Clone with zero tips still creates folder + anchors + README.

Copy: **Cloned · no tip sheets yet. Seal once, then teammates can Pull.**

### Explicit non-goals (v1)

- Bind as a product step
- Watch folder → auto Seal
- Bidirectional geometry merge
- Composer lanes as remotes
- Hollow Seal viewer

---

## Gaps closed

| Gap | Fix |
|-----|-----|
| Bind ≠ clone | One verb: Clone |
| Triple bind / dual ids | One `.ooo/vault.json` with both ids |
| localStorage-only link | Disk truth + Open vault folder |
| Lying safe pull | sha skip + Take cloud |
| Seal everything | Dirty-only Seal vault |
| Wrong-vault write | Refuse on Open / Pull |
| sheets/ drift | Flat + relative sheet_key |

---

## Build order (after approval)

1. **Copy + IA** - Empty states and menus: Clone vault… / Open vault folder…; status strip; remove Bind/Link.
2. **`handleCloneVault`** - Empty dest → write vault.json (both ids) → reuse vault-package download path.
3. **`handleOpenVaultFolder`** - Validate anchors → hydrate cache → refuse wrong vault → optional Pull.
4. **Pull policy** - sha skip, Take cloud, locked skip, wrong-vault refuse.
5. **Seal dirty** - gos-cli cheap status; filter Seal vault.
6. **Retire Bind UI** - Keep low-level IPC only if required; no user-facing Bind.
7. **Docs** - This file remains canonical; update help + retire Bind language in `VAULT_LOCAL_FOLDERS.md` / vault-folder-sync-plan flat note.

---

## Acceptance

- New vault on Desk: **Clone** / **Open vault folder** only (no Bind).
- Clone empty dest → tips + `.ooo/vault.json` (both ids) → status shows path.
- Open wrong vault folder → refused.
- Pull: identical sha skipped; conflicts listed with Take cloud; locked skipped.
- Seal dirty only seals changed/untracked tips.
- Seal never moves canvas geometry.
- Second PC: Clone (or Open existing) → Pull → Open Exact / OooConnect; History shared.

## Later (not v1)

BranchExplore subfolders, PR/merge folder sync, web full-folder zip parity, rename Import to "Publish local tree."
