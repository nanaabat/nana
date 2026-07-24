# Local folders and vaults (beyond Bind)

Desk is not Git. The working metaphor is closer to **clone a vault home, Seal Landable tips, Pull / Open Exact on purpose**. This doc goes past the first mapping table: what exists, what confuses people, and what to lock next.

## 1. One-line product story

**A vault is the cloud identity. A local folder is optional working storage for tip sheets.** Bind links them. Download / Pull materializes tips. Seal publishes. Nothing silently two-way syncs. Nothing Lands CAD geometry except explicit Open Exact / Land.

## 2. GitHub mapping (still true)

| GitHub | Desk / ESI today | Target |
|--------|------------------|--------|
| Local clone | Linked folder + Download vault / Pull vault | Clone = materialize tips; Bind alone = link only |
| Remote repo | ESI project + OOO Core vault | Keep both ids explicit on disk |
| Commit + push | GOS Seal (+ Chronicle stamp) | Seal = Landable tip |
| Pull / checkout | Pull vault, Pull sheet, Open Exact | Explicit only; never auto-Land |
| Status / dirty | gos-cli local history exists; Desk barely surfaces it | Status strip before Seal vault |
| Branch / PR | `.ooo` working_branch + GOS concurrent lanes | StayOnMain / BranchExplore; merge reserved |

## 3. What actually lives on disk today

Three bind layers can coexist. That is the main architecture debt.

```
linked-folder/
  BAN.3dm, DETAIL.3dm, …     # tip sheets (flat today; plan once floated sheets/)
  README.md                  # written once on Download/Pull (no overwrite)
  .ooo/
    config.json              # OOO/CLI desk bind (branches, Echo pins) - optional on Bind
    vault.json               # package bind (Core vault_id, ESI project refs)
    sheets.json              # tip manifest snapshot
    <filename>.json          # Rhino OooConnect sidecar beside each tip
    previews/                # optional preview captures
  .gos/
    config.json              # GOS bind (vault_id = ESI project id)
    HEAD                     # ref: tips/main
    refs/ · moments/ · index/  # gos-cli local history (Desk mainly seeds config+HEAD)
```

Device path memory (not portable): renderer `localStorage` key `esi_desktop_vault_folder_paths` maps ESI project id → `{ path, label, updatedAt }`.

### Bind vs clone (user-visible)

| Action | What it does today | What users think it does |
|--------|--------------------|--------------------------|
| **Bind / Link folder** | Remembers path; writes `.gos/config.json` by default | "I cloned the vault" |
| **OOO Connect bind** | Also writes `.ooo/config.json` | Same confusion, plus dual vault ids |
| **Download vault** | Closest to clone: bind + tip files (safe write) | Correct mental model |
| **Pull vault** | Refresh tips into linked folder (safe write) | `git pull` |
| **Import folder** | MAP-1 publish of local tree into Chronicle | Opposite direction of Pull |

**Rule to ship in copy:** Bind = linked, not cloned. Until the first successful Download / Pull vault, status must say **Linked · empty of cloud tips** (or equivalent).

## 4. Verbs vs the linked folder

| Verb | Needs linked folder? | Disk effect | Geometry |
|------|----------------------|-------------|----------|
| Seal (sheet) | Prefer yes (auto-attach) | Upload pieces; Chronicle stamp | No Land |
| Seal vault | Yes | Batch Seal scanned sheets | No Land |
| Pull (sheet) / Pull moment | Yes | Overwrite that sheet | Optional open in CAD |
| Pull vault / Download vault | Yes (or creates link) | Safe write tips + bind files | No Land |
| Open Exact / Download exact | No | Linked folder **or** Downloads/ESI Chronicle + sidecar | Open Exact may Land host file |

Safe write today: skip if a non-empty file already exists; skip locked/open. It does **not** compare sha or mtime. UI copy that says "keeps newer local edits" overclaims.

## 5. Sharp gaps (beyond the first plan)

1. **Triple bind, dual vault ids**  
   `.ooo/config.json` may store ESI UUID *or* Core `proj_…`. `.ooo/vault.json` and Rhino sidecars use Core id. `.gos/config.json` uses ESI project id. Download vault and OOO Connect Bind disagree on `vault.id`.

2. **Bind ≠ clone**  
   Default Bind does not materialize tips. Users discover Download / Pull separately.

3. **Path memory is browser-local**  
   Clearing Desk localStorage drops the link even when `.ooo` / `.gos` remain on disk. Hydration from disk anchors should win.

4. **Pull policy incomplete**  
   Planned: sha-equal skip, Take cloud force, optional `.cloud.3dm`, refuse wrong vault id. Shipped: keep any existing file; no force-take-cloud in UI; wrong-vault refuse not enforced on Pull/Download.

5. **Seal vault ≠ dirty Seal**  
   gos-cli can compute dirty/untracked. Desk Seal vault seals every scanned non-meta file.

6. **Layout drift**  
   Older plan used `sheets/BAN.3dm`. Ship is flat filenames. Need a forever rule: flat + `sheet_key` = relative path, or migrate to `sheets/`.

7. **Lane overload**  
   Composer lanes (model/drawings/…) ≠ vault map grouping ≠ GOS `main` tip lane. Package Download is main-only. Map lanes are not sync roots.

8. **Open Exact without Bind**  
   Intentional for Fork / laptop B, but weakens "one repo root" unless status explains where the file landed.

9. **No background sync**  
   Correct. Status UX still missing: linked path, dirty count, last Seal, last Pull, clone vs link.

10. **Import vs Pull same word "folder"**  
    Opposite directions. Copy must separate **Publish local tree** from **Retrieve cloud tips**.

## 6. Target model to lock (next design pass)

### A. One bind contract

On disk, always write both:

- `esi_project_id` (ESI UUID)
- `ooo_vault_id` (Core `proj_…`)

Stop writing only one id into a generic `vault.id` without labeling which family it is. Prefer `.ooo/vault.json` as the package truth and keep `.ooo/config.json` for branches / Echo pins. Keep `.gos` for local history, keyed to ESI project id.

### B. Clone ladder (UX)

1. **Link** - Bind folder (path + anchors).  
2. **Clone** - Download vault (first materialize).  
3. **Update** - Pull vault (safe refresh).  
4. **Overwrite one tip** - Pull sheet / Open Exact / Take cloud (explicit).  
5. **Publish** - Seal / Seal vault (dirty-filtered).

Never imply step 1 did step 2.

### C. Status strip (Desk)

Always visible when a vault is open:

- Linked path (or "Not linked")
- Clone state: Linked only | Tips present | Pull needed
- Dirty / untracked count (from gos-cli cheap status when `.gos` exists)
- Last Seal · Last Pull
- Primary actions: Link · Download vault · Pull vault · Seal dirty

### D. Pull policy (E2 / E10)

- Same sha → skip  
- Local exists, cloud differs → keep local; offer **Take cloud tip** (force) and optional keep-as-`.cloud.ext`  
- `.ooo/vault.json` vault id ≠ active vault → refuse write  
- Locked file → skip with clear reason (open in Rhino / InDesign)

### E. Seal vault policy

Seal only dirty + untracked tip sheets. Never re-Seal unchanged tips by default. Never Seal `.ooo/` / `.gos/` / README.

### F. Sheet path forever rule (pick one)

**Recommendation:** declare **flat root + relative `sheet_key`** as canonical. Treat `sheets/` as abandoned plan language. Document that renaming a file is a new sheet key unless we add an explicit rename Seal later.

### G. Branches (folder-aware, still not Git)

- StayOnMain: tips under linked root, `working_branch = main`.  
- BranchExplore: optional subfolder or parallel root recorded in `branch_roots`; Seal goes to concurrent lane; no auto-Land onto main.  
- Merge / PR stays product chrome + reserved `.ooo` merge fields, not folder sync.

## 7. What we will not build

- Background bidirectional sync or watch→Seal  
- Treating composer lanes as separate remotes  
- Hollow Seal viewers (Open Exact / Land only)  
- Silent overwrite of local tips on Pull vault  
- Em-dash marketing copy that calls Desk "Git for CAD"

## 8. Suggested delivery order

1. **Copy + status strip** - Link vs Clone vs Pull; dual-id honesty.  
2. **Bind contract cleanup** - both ids on disk; hydrate link from `.ooo`/`.gos` if localStorage missing.  
3. **Dirty Seal vault** - wire gos-cli status; filter Seal vault.  
4. **Pull policy** - sha skip + Take cloud + wrong-vault refuse.  
5. **BranchExplore folder story** - only after 1–4 feel boring.

## 9. Related code and docs

- Desk: `src/renderer/renderer.js` (`LS_VAULT_FOLDER_PATHS`, Seal/Pull/Download vault), `src/main/main.js` (bind, safe write)
- Package: `new/esi/lib/ooo/vault-package.ts`, `vault-bind.ts`
- Plans: `ooo/docs/vault-folder-sync-plan.md`, `ooo/docs/gos-local-history.md`, ADR-012
- Laws: `ooo/docs/ooo-laws.md`, `ooo/.cursor/rules/seal-land-identity.mdc`
- Vocabulary: `new/esi/docs/ooo-vocabulary.md`
