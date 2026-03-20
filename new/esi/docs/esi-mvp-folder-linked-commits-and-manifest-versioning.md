# Esi MVP+ â€” Folder-linked commits and manifest-based state versioning

**Status:** Planning only.  
**Purpose:** Define how a desktop-linked **project folder** can become the source of truth for commits, while Esi stores each commit as an immutable **state** with a folder-level manifest.

**Related:** `esi-desktop-learnings-last-2-days.md`, `esi-mvp-sync-client-state-machine.md`, `esi-mvp-project-timeline-security-and-sync.md`, `esi-mvp-manifest-schema-and-storage-references.md`, `esi-desktop-contract.md`, `esi-desktop-contract.md`, `esi-desktop-contract.md`, `esi-mvp-lanes-tags-lineage-data-model.md`, `esi-mvp-state-versioning-restore-and-compare.md`.

---

## 1. Why this doc exists

The current planning model is strong for:

- manual web commits
- one primary file per state
- optional previews
- timeline-based memory

But for real creative work, users often think in terms of a **project folder**, not one isolated file.

Example:

- `model/`
- `drawings/`
- `presentation/`
- `exports/`
- `references/`

What they want is:

> â€œThis folder is my project source. When meaningful changes happen, I want to commit the projectâ€™s new state.â€

That means the next planning layer is not just â€œwatch one file.â€  
It is:

- **link one project to one folder**
- detect changes across the tracked folder
- create a new state representing the **whole folder at that moment**
- upload only changed files when possible
- keep older states fully recoverable

---

## 2. Core idea

### 2.1 Source of truth

- **Desktop folder** = working source
- **Esi state** = immutable snapshot of that folderâ€™s tracked contents at commit time

### 2.2 Important rule

A new commit should **not overwrite history**.

It should:

- create a **new state**
- update the projectâ€™s **current pointer**
- keep all previous states available

So the system â€œoverridesâ€ only:

- the **current state pointer**

It does **not** override:

- earlier state records
- earlier file snapshots
- timeline history

---

## 3. Folder-linked project model

## 3.1 One-time pairing

Each project can be linked to one primary working folder in MVP+.

Example:

```text
Project: Pavilion 2026
Linked folder: /Users/me/Work/Pavilion2026
```

### Pairing result

The sync client stores:

- `project_id`
- `folder_path`
- device id
- baseline manifest hash
- last committed state id

### MVP+ recommendation

- **One project -> one primary linked folder**
- later: multiple linked folders per project if needed

---

## 4. What a state means in folder-linked mode

In folder-linked mode, a state is not â€œjust one uploaded file.â€

It is:

> the complete tracked project folder, as of a particular commit moment

That does **not** mean every commit uploads every file again.

It means each state stores a **manifest** that describes the full tracked folder state, while the upload system can optimize what bytes actually move.

---

## 5. Canonical model: logical snapshot, physical delta upload

This is the key design decision.

### Logical model

Every state represents the **whole tracked folder**.

### Physical model

Only **changed files** are uploaded on each commit.

Unchanged files are:

- referenced from previous stored blobs
- still included in the new stateâ€™s manifest

### Summary

```text
Every commit = full logical folder snapshot
Every upload = changed files only
```

This gives:

- fast commits
- complete state history
- restore of any older state
- less storage duplication

---

## 6. Manifest model

## 6.1 What the manifest is

A manifest is the structured record of the tracked folder at commit time.

It should include:

- project id
- state id
- parent state id
- commit timestamp
- lane context if applicable
- file list
- per-file metadata

## 6.2 Per-file manifest entry

Each tracked file entry should include:

- relative path within linked folder
- original filename
- file size
- mime type
- sha256
- artifact role
- lane hint (optional later)
- preview relationship if applicable
- blob reference / storage path
- change type

Recommended `change_type` values:

- `added`
- `modified`
- `unchanged`
- `deleted`

## 6.3 Folder-level state shape

```text
State
  -> manifest
      -> files[]
           -> relative_path
           -> sha256
           -> blob_ref
           -> change_type
```

---

## 7. What files are tracked

The linked folder should not blindly include everything.

### Track by default

- supported creative source files
- exported previews
- important PDFs/images

### Ignore by default

- temp files
- autosave files
- app cache files
- OS metadata clutter
- generated junk

Examples:

- `*.tmp`
- `*Autosave*`
- `.DS_Store`
- `Thumbs.db`
- editor lock files

### Recommendation

Have explicit include/exclude rules later, similar in spirit to:

- `.gitignore`
- but for creative workflows

Potential name later:

- `.esiignore`

---

## 8. Commit algorithm in folder-linked mode

## 8.1 Detection

```text
ON folder_change_event:
  ignore temp/autosave/cache patterns
  mark candidate files dirty
  start debounce timer
```

## 8.2 Stabilization

```text
AFTER debounce window:
  rescan dirty files
  compute hashes
  compare with previous committed manifest
```

## 8.3 Decision

```text
IF no tracked file changed:
  no-op
ELSE:
  show desktop prompt
```

## 8.4 Commit prompt

Recommended desktop prompt:

- `Project updated`
- `Commit new version to Esi?`

Actions:

- `Commit now`
- `Later`
- `Ignore`

Optional extra:

- quick message field
- lane suggestion

## 8.5 Commit execution

```text
1. build new manifest
2. diff manifest against last committed manifest
3. create new state shell
4. upload changed files only
5. reference unchanged blobs from prior state
6. record deleted files in manifest
7. attach previews if available
8. finalize state
9. mark new state current
```

---

## 9. Change semantics

## 9.1 Added file

- new path exists in folder
- no previous manifest entry
- upload new blob

## 9.2 Modified file

- same relative path
- hash changed
- upload new blob

## 9.3 Unchanged file

- same relative path
- same hash
- reuse prior blob reference

## 9.4 Deleted file

- existed in prior state
- missing now
- do not delete historical blob
- mark deleted in new manifest

This is important:

- deleting locally affects the **new state**
- it must **not erase older states**

---

## 10. Preview generation in folder-linked mode

This is where folder-linked commits can feel much smoother.

### 10.1 Best UX

Do **not** require users to manually upload a preview image every time.

Instead, the desktop helper should try, in order:

1. use existing exported preview already inside the linked folder
2. use embedded/OS thumbnail if good enough
3. use app/plugin-generated preview at commit time
4. fall back to metadata-only if no preview available

### 10.2 Primary rule

- primary source file is authoritative
- preview is assistive

### 10.3 3D case

For architecture / Rhino:

- source `.3dm` remains primary
- preview pack can be:
  - `front`
  - `back`
  - `left`
  - `right`
  - `perspective`

This can either:

- live in the folder already
- or be generated during commit by a future helper/plugin

---

## 11. Folder structure and lanes

Folder-linked commits pair naturally with lanes.

Example:

```text
Pavilion2026/
  model/
  drawings/
  presentation/
  exports/
```

Possible lane inference later:

- `model/` -> `model`
- `drawings/` -> `drawings`
- `presentation/` -> `presentation`

### MVP+ recommendation

Do not require folder-based lane inference at first.

Instead:

- commit can have one primary lane
- folder structure can suggest it later

This keeps commit decisions simple while still supporting richer organization later.

---

## 12. Restore model in folder-linked mode

Folder-linked states make restore more powerful, but also more dangerous.

### Restore choices later

1. **Download individual file**
2. **Download full state package**
3. **Restore full state to linked folder**
4. **Restore selected files only**

### Safety rules

- never overwrite silently
- always show affected files
- allow restore as copy
- optionally create local backup before overwrite

### Key rule

Restoring a folder-linked state should rebuild the chosen historical manifest, not guess from the current disk contents.

---

## 13. Storage and deduplication implications

Folder-linked manifests imply a more advanced storage model.

### Good news

If files are hash-addressed, unchanged files do not need re-upload.

### Recommended storage thinking

- blob identity can be content-hash-based internally
- multiple states may reference the same blob
- deleting a newer state must not remove blobs still referenced by older states

This suggests future need for:

- reference counting or equivalent blob reachability logic

---

## 14. Security and trust implications

Folder-linked commits increase power, so security must increase too.

### Required safeguards

- explicit folder <-> project pairing
- trusted device registration
- secure token storage in OS keychain
- revocable device access
- no raw secrets in project folder
- signed upload/download URLs
- checksum verification
- path normalization to prevent traversal issues

### Critical folder-safety rule

The sync client must never follow arbitrary paths outside the linked root silently.

That means symlink / alias policy must be explicit:

- either forbid external symlink traversal in MVP
- or prompt clearly when linked content escapes the root folder

---

## 15. Why this is better than file-by-file manual upload

Folder-linked versioning matches how creatives actually work:

- one project
- many related source files
- multiple tools
- repeated updates over time

It reduces friction because the user no longer thinks:

- â€œwhich single file should I upload?â€

Instead they think:

- â€œthis project changed; commit the new versionâ€

That is a much stronger desktop mental model.

---

## 16. Recommended phase sequence

### Phase A

- current web-first single-file commit
- timeline + state memory

### Phase B

- folder linking in desktop client
- manifest diff
- desktop `Commit new version?` prompt
- changed-files-only upload

### Phase C

- automatic preview detection / generation
- lane suggestions from folder structure
- selective restore

### Phase D

- multi-folder projects
- richer lineage between folder states
- collaboration-aware divergence handling

---

## 17. Summary

The right long-term model is:

- **folder is the working source**
- **state is the immutable memory**
- **manifest describes the full folder**
- **upload sends only changed files**
- **current pointer moves forward**
- **history remains intact**

That gives Esi a smooth workflow for creative projects with 3D, 2D, presentation, and related files, without forcing users to manually rebuild the project context on every commit.

