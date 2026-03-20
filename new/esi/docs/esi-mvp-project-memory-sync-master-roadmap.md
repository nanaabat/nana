# Esi â€” Project memory and desktop sync master roadmap

**Status:** Planning only.  
**Purpose:** Provide one master roadmap that sequences the full project-memory system from todayâ€™s project initialization through timeline, manifests, desktop pairing, sync, previews, and device trust.

**Related:** `esi-mvp-how-projects-work-on-the-platform.md`, `esi-mvp-project-timeline-security-and-sync.md`, `esi-mvp-folder-linked-commits-and-manifest-versioning.md`, `esi-mvp-manifest-schema-and-storage-references.md`.

---

## 1. Big picture

The full system has one goal:

> work on a desktop project folder, commit meaningful changes into Esi, and reliably recover any historical state later

That requires several layers working together:

1. project creation
2. timeline + state memory
3. file packaging
4. folder linking
5. manifest diffing
6. secure desktop auth
7. smooth commit prompts
8. safe restore

---

## 2. System map

```mermaid
flowchart TD
  CreateProject[CreateProject] --> ProjectPage[ProjectPageTimeline]
  ProjectPage --> WebCommit[WebCommit]
  WebCommit --> StateMemory[StateMemory]
  DesktopFolder[LinkedFolder] --> Pairing[FolderPairing]
  Pairing --> Manifest[ManifestBuildAndDiff]
  Manifest --> Prompt[DesktopCommitPrompt]
  Prompt --> Upload[StartUploadFinish]
  Upload --> StateMemory
  StateMemory --> Restore[RestoreAndCompare]
  Auth[DesktopAuthAndDeviceTrust] --> Pairing
  Auth --> Upload
  Preview[AutoPreviewStrategy] --> Prompt
  Preview --> Upload
```

---

## 3. What already exists

### Already built or planned enough to build

- project initialization UI
- project page starter flow
- basic commit/timeline web flow
- timeline/security/sync planning docs
- folder-linked and manifest planning docs

### Still planning-heavy

- desktop folder pairing
- tracked-file rules / `.esiignore`
- device trust + revocation
- folder-manifest storage model
- preview automation

---

## 4. Recommended build phases

## Phase 1 â€” web memory baseline

Goal:

- project is no longer a dead end

Includes:

- create project
- create manual commit from web
- timeline list
- mark current
- download
- compare with preview artifacts when available

Success signal:

- user can create a project and record multiple states manually

---

## Phase 2 â€” folder-linked desktop foundation

Goal:

- desktop can link one folder to one project

Includes:

- desktop auth
- device identity
- folder pairing
- initial scan
- tracked/ignored file rules

Success signal:

- desktop knows what folder belongs to what project

---

## Phase 3 â€” meaningful desktop commit flow

Goal:

- changes in the folder become easy commit opportunities

Includes:

- file watching
- debounce
- no-change detection by hash
- desktop `Commit new version?` prompt
- start -> upload -> finish using same API shape

Success signal:

- user can keep working in desktop apps and record states with minimal friction

---

## Phase 4 â€” manifest-based folder snapshots

Goal:

- each state logically represents the whole folder

Includes:

- manifest per state
- changed-files-only upload
- unchanged-file blob reuse
- deleted-file entries
- historical folder reconstruction model

Success signal:

- old folder states can be rebuilt exactly from manifests and blob refs

---

## Phase 5 â€” preview automation

Goal:

- commits feel fast and visually useful

Includes:

- existing-preview detection
- OS thumbnail fallback
- app/plugin preview generation later
- 3D view-pack strategy

Success signal:

- compare UI usually has a visual artifact without manual preview upload every time

---

## Phase 6 â€” safer desktop restore

Goal:

- restore historical states back to local folders safely

Includes:

- restore plan preview
- overwrite warnings
- restore as copy
- backup-before-overwrite option
- selective restore later

Success signal:

- user can recover an old project state without fear of silent overwrite

---

## 5. Dependency order

Some parts should not be built before their prerequisites.

### Dependency chain

```text
timeline memory
  -> desktop pairing
  -> desktop commit prompt
  -> manifest diff + blob reuse
  -> restore-to-folder
```

### Practical order

1. web memory first
2. desktop auth + folder pairing
3. desktop commit prompt
4. manifest/blob model
5. restore-to-folder
6. preview automation improvements

---

## 6. Planning docs by concern

| Concern | Doc |
|--------|-----|
| Platform overview | `esi-mvp-how-projects-work-on-the-platform.md` |
| Timeline and safeguards | `esi-mvp-project-timeline-security-and-sync.md` |
| Folder-linked source model | `esi-mvp-folder-linked-commits-and-manifest-versioning.md` |
| Manifest + blob structure | `esi-mvp-manifest-schema-and-storage-references.md` |
| Desktop sync client behavior | `esi-mvp-sync-client-state-machine.md` |
| Folder pairing and tracked files | `esi-desktop-contract.md` |
| Desktop auth and device trust | `esi-desktop-contract.md` |
| Desktop-to-web auth handoff | `esi-desktop-contract.md` |
| Desktop prompt + previews | `esi-desktop-contract.md` |
| Lanes/tags/lineage | `esi-mvp-lanes-tags-lineage-data-model.md` |
| Multi-device divergence/conflicts | `esi-mvp-multi-device-divergence-and-conflict-policy.md` |
| Private/public memory exposure | `esi-mvp-private-public-exposure-for-memory-previews-and-files.md` |
| Planning completion index | `esi-mvp-project-memory-and-sync-planning-index.md` |

---

## 7. Critical product decisions now settled

- one ordered project timeline first
- state history is immutable
- current pointer moves; history does not disappear
- folder is working source, state is memory
- one logical folder snapshot can reuse unchanged blobs
- desktop prompt is preferred over noisy auto-commit
- previews should be automated where possible, not manually required every time

---

## 8. Biggest future topics beyond this feature

These are important, but come after the current feature-planning set:

- multiple linked folders per project
- collaboration-aware divergence / branching
- richer lane automation from folder structure
- server-side preview rendering for proprietary formats

---

## 9. Suggested next execution order

If building from this roadmap, the next concrete implementation order should be:

1. stabilize and test current web commit/timeline flow
2. add missing state/file API hardening
3. build desktop auth handoff
4. build folder pairing prototype
5. implement tracked-file rules
6. implement desktop commit prompt
7. introduce manifest storage model

---

## 10. Summary

This roadmap turns the project from a simple web container into a real creative-memory platform by layering:

- project creation
- state history
- timeline UX
- folder-linked desktop workflow
- secure device trust
- manifest-based restoreable snapshots
- preview-assisted compare

That roadmap is now backed by a complete planning set for this feature; use `esi-mvp-project-memory-and-sync-planning-index.md` as the entry point.

