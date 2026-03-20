# Esi MVP+ â€” Private/public exposure for memory, previews, and files

**Status:** Planning only.  
**Purpose:** Define what parts of project memory stay private, what can appear in public/unlisted views, and how manifests, previews, and raw source files should be exposed safely.

**Related:** `esi-mvp-project-timeline-security-and-sync.md`, `esi-mvp-manifest-schema-and-storage-references.md`, `esi-mvp-activity-and-sharing-design.md`, `esi-mvp-project-initialization.md`.

---

## 1. Goal

Esi has two very different audiences:

- **owner/private workflow**
- **viewer/public or unlisted workflow**

The platform must not accidentally expose:

- raw source files
- internal folder structure
- deleted-file history
- sensitive manifests

while still allowing meaningful public sharing.

---

## 2. Exposure layers

### Private owner view

Can access:

- full timeline
- lane/tag/lineage hints
- manifests
- restore/download actions
- raw source artifacts
- deleted-file history

### Unlisted / public viewer

Should default to:

- curated previews
- high-level state summary
- selected metadata only

Should **not** default to:

- raw source downloads
- full manifest details
- internal file paths
- deleted entries

---

## 3. Recommended default policy

### Private

- full memory access for owner

### Unlisted

- preview-first, read-only
- raw downloads only if owner explicitly enables them

### Public

- curated preview-first portfolio behavior
- raw source downloads off by default

---

## 4. Manifest exposure rules

Manifests are highly sensitive because they reveal:

- folder structure
- process stages
- deleted assets
- internal filenames

### Rule

Manifest data should remain **owner-only** by default.

Public/unlisted views may derive summary information from manifests, but should not expose the manifest directly.

Examples of safe derived info:

- state date
- commit message
- lane label
- preview availability

Examples of unsafe direct exposure:

- `model/private-alt-scheme.3dm`
- `presentation/client-redline-final-final.indd`
- deleted file history

---

## 5. Preview exposure rules

Previews are the safest thing to expose publicly.

Default policy:

- previews may be shown in public/unlisted views when project visibility allows
- previews should be treated as curated presentation artifacts

Owner can later choose whether a preview artifact is:

- private only
- viewer-visible
- portfolio-highlighted

---

## 6. Raw source file exposure rules

Raw source downloads should be treated as a separate permission.

Default:

- owner only

Optional later:

- allow raw download on public project
- allow raw download on specific states only

This should always be an explicit opt-in.

---

## 7. State-card differences by audience

### Owner card

- full actions
- source filename
- compare
- download
- mark current
- internal metadata

### Viewer card

- preview
- commit/state summary
- maybe lane
- maybe date

No restore or owner-only management actions.

---

## 8. Signed URL policy

Public preview exposure should not automatically mean public raw-file access.

Recommended:

- previews may use separate signed/viewer URLs
- raw source downloads remain short-lived and owner-authenticated unless explicitly shared

This keeps preview-sharing and source-sharing as separate concerns.

---

## 9. Summary

The safe rule is:

- **memory is private by default**
- **previews are the shareable layer**
- **raw source files are protected**
- **manifests stay owner-only**

That lets Esi behave like both a private creative memory system and a public portfolio layer without leaking process details by accident.

