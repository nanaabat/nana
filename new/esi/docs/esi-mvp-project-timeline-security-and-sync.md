# Esi MVP â€” Project timeline, security, and sync design

**Status:** Planning only.  
**Purpose:** Define how the **project page timeline** should work, how **states** appear and are managed, and what **security / sync / integrity safeguards** are required so creative files are recorded smoothly and safely.

**Related:** `esi-mvp-how-projects-work-on-the-platform.md`, `esi-mvp-technical-spec.md`, `esi-mvp-state-versioning-restore-and-compare.md`, `esi-mvp-workflows-and-algorithms-detailed-plan.md`, `esi-mvp-folder-linked-commits-and-manifest-versioning.md`, `esi-mvp-manifest-schema-and-storage-references.md`, `esi-desktop-contract.md`, `esi-desktop-contract.md`, `esi-desktop-contract.md`, `esi-mvp-web-ui-state-machine.md`, `esi-mvp-sync-client-state-machine.md`, `esi-mvp-lanes-tags-lineage-data-model.md`.

---

## 1. Why this doc exists

Today, project initialization creates the **container**, but the real product value begins when the project accumulates **memory**: states, files, compare points, restore points, and a readable timeline.

This document is the planning bridge between:

- **project initialization**
- **web commit flow**
- **desktop sync flow**
- **security / trust rules**
- **creative-file versioning**

It should answer:

1. What does the project page show before and after memory exists?
2. How do states appear, group, filter, and relate to one another?
3. What must the platform do to keep file history safe, trustworthy, and recoverable?

---

## 2. Resolved MVP decisions

This doc settles several planning conflicts from earlier docs.

### 2.1 Timeline structure

**Decision:** MVP uses **one ordered timeline per project** with **lane filters**, not separate branch graphs.

Why:

- simplest mental model
- easiest to ship
- still supports architect workflows with `model`, `drawings`, `presentation`
- avoids premature Git-style branching complexity

### 2.2 Restore semantics

**Decision:** MVP restore has two modes:

1. **Download this state** â€” always available
2. **Mark as current** â€” moves the Esi pointer only

**Not in MVP:** â€œrestore by creating a new commitâ€ as the default restore behavior.

Why:

- safer and simpler
- avoids rewriting history semantics too early
- keeps restore independent from desktop overwrite behavior

Future:

- â€œCreate restore commit from state Xâ€ can be added later if needed

### 2.3 Canonical file package per state

**Decision:** Each state has:

- **one required primary file**
- **zero or more optional preview artifacts**

So the state package is:

```text
StatePackage = PrimarySourceFile + OptionalPreviewFiles[]
```

This resolves the earlier tension between:

- â€œone main file per stateâ€ for MVP simplicity
- â€œprimary + previewâ€ for useful compare UX

Interpretation:

- the **primary file** is authoritative for restore
- **preview files** are non-authoritative helpers for compare and sharing

### 2.4 Activity relationship

**Decision:** Timeline memory is always based on **states**.  
Account-level activity may include **project creation** as a light onboarding signal, but timeline semantics remain **state-first**.

---

## 3. Timeline mental model

The timeline is the **memory view** of a project.

Each state is a recorded moment with:

- who created it
- when it was recorded
- why it matters (commit message)
- what file package belongs to it
- what lane it belongs to
- how it relates to earlier work

### 3.1 Core model

```mermaid
flowchart TD
  Project[Project] --> Timeline[Timeline]
  Timeline --> StateA[State]
  Timeline --> StateB[State]
  StateA --> PrimaryA[PrimaryFile]
  StateA --> PreviewA[PreviewFiles]
  StateA --> LaneA[Lane]
  StateA --> TagsA[Tags]
  StateA --> ParentA[Lineage]
```

### 3.2 Timeline principles

1. **Project page is the source of memory**
2. **Newest meaningful states should be easy to find**
3. **Timeline should not look empty and broken when there are zero states**
4. **Advanced structure must not obscure the basic â€œrecord a momentâ€ workflow**

---

## 4. Timeline screen anatomy

## 4.1 Empty project state

When `state_count = 0`, the project page should show:

- project header (title, metadata, project URL)
- short explanation:
  - â€œThis project exists, but nothing has been recorded yet.â€
- one primary CTA:
  - **Add first commit**
- one supporting line:
  - â€œWork on your desktop, then record a state here.â€

Optional secondary actions:

- Copy project link
- Learn how sync works

Avoid:

- compare UI
- restore UI
- complex lane controls before first state exists

## 4.2 Project header

The header should stay above the timeline and include:

- project title
- short description
- visibility badge
- project URL / public path preview
- primary CTA:
  - **Add first commit** or **Create commit**

Optional later:

- lane filter chips
- share button
- sync status summary

## 4.3 Timeline list

**Recommendation:** newest-first list in MVP.

Why:

- latest work is usually what people want first
- aligns with â€œcurrentâ€ state concept
- supports quick return to the newest commit

Each item should be a **state card**.

---

## 5. State card anatomy

Every state card should have the same structure.

### 5.1 Required information

- commit message
- timestamp
- author / source (`web_manual`, `sync_client`, etc.)
- primary filename
- primary file size
- state type (`commit`; `draft` later)
- â€œCurrentâ€ badge when applicable

### 5.2 Optional context

- lane badge
- tags row
- lineage hint:
  - `Derived from Model v2`
  - `Continues previous drawing state`
- preview thumbnail strip

### 5.3 Actions on each card

Primary actions:

- **Download**
- **Compare**

Secondary actions:

- **Mark current**
- **View details**

Later:

- Restore to folder
- Create follow-up state from this one

### 5.4 Card hierarchy recommendation

```text
[Current badge] [Lane badge] [Timestamp]
Commit message
Primary file summary
Tags / lineage hint
Preview thumbnails (if any)
Actions: Compare | Download | Mark current
```

---

## 6. Ordering, grouping, filters, and lanes

## 6.1 Ordering

**MVP default:** sort states by `created_at DESC`.

Tie-break:

- `state_id` deterministic secondary sort

## 6.2 Grouping

In MVP, do **not** introduce heavy grouping logic yet. Use lightweight grouping only:

- date separators if useful
- later: draft collapse under commit

Do not start with:

- graph view
- nested branch tree
- expandable lineage tree by default

## 6.3 Lane filters

Top-level filters:

- `All`
- `Model`
- `Drawings`
- `Presentation`
- later: custom lanes

Behavior:

- default = `All`
- selecting a lane narrows visible states
- timeline order does not change; filter changes visibility only

## 6.4 Tag behavior

Tags are supplemental:

- not required
- not structural
- useful for temporary or review-specific meaning

Examples:

- `midreview`
- `client`
- `diagram`
- `final`

## 6.5 Lineage behavior

Lineage should initially appear as a **hint**, not a graph.

Examples:

- `Derived from Rhino v2`
- `Forked from Presentation v3`
- `Restored from Drawings v5`

That gives users context without overwhelming the timeline.

---

## 7. Compare, download, and restore placement

## 7.1 Compare

Compare should be available from the timeline directly.

MVP interaction:

- user selects two states
- compare view appears in:
  - side panel, or
  - dedicated compare mode

The timeline remains the source list; compare is a view layered on top.

## 7.2 Download

Download should be a direct per-state action.

Behavior:

- signed URL
- downloaded filename should default to original filename
- preview files can be separately downloadable if exposed later

## 7.3 Restore

MVP restore actions:

- **Download this state**
- **Mark as current**

Desktop overwrite is **not** implied by â€œmark current.â€

When desktop restore exists later, it should be a distinct action:

- **Restore to linked folder**

---

## 8. File package model for creative files

## 8.1 Canonical state package

Each state should store:

### Primary artifact

- exactly one authoritative source file
- examples:
  - `.3dm`
  - `.ai`
  - `.psd`
  - `.indd`
  - `.pdf`

### Optional preview artifacts

- zero or more lightweight files intended for:
  - compare
  - timeline thumbnails
  - public/read-only views

Examples:

- `preview.png`
- `preview.pdf`
- `front.png`
- `perspective.png`

### Metadata

- original filename
- size
- mime type
- sha256
- upload source
- preview role if applicable

## 8.2 Why this is the right MVP package

This model gives:

- simple restore logic
- better compare UX for non-previewable binaries
- a smooth path to public viewers later

without requiring server-side conversion infrastructure in MVP.

## 8.3 3D recommendation

For 3D source files:

- primary artifact = source file
- previews = optional user-supplied view pack

Recommended preview roles:

- `front`
- `back`
- `left`
- `right`
- `perspective`

The source file remains the only authoritative restore artifact.

---

## 9. Security model for timeline, upload, restore, and sync

## 9.1 Identity and ownership

Rules:

- every project belongs to one `owner_id`
- every state belongs to one project
- every file belongs to one state
- all write actions require authenticated ownership checks

The database must enforce this via:

- RLS on `projects`
- RLS on `states`
- RLS on `state_files`

API must additionally enforce:

- project ownership on `start`
- state ownership on `finish`
- ownership on compare/detail/download/restore

## 9.2 Signed URL model

Storage paths must never be treated as public URLs.

Rules:

- upload uses short-lived signed PUT URL
- download uses short-lived signed GET URL
- URL expiry should be short enough to reduce leakage risk
- preview access in public views should use separate policy from private source downloads

## 9.3 Service-role and client boundaries

Rules:

- browser gets only anon public key
- service-role key stays server-only
- sync client should also use authenticated user/session flow, not embedded service secrets

## 9.4 Device trust model for sync client

When desktop sync ships, the system should treat the desktop as a trusted-but-revocable device.

Recommended model:

- each device has a registered device id
- desktop signs in via normal auth
- refresh token stored in OS keychain / secure credential store
- local device mapping stored separately from server session tokens

Required controls:

- revoke device from account settings
- rotate refresh token on suspicious activity
- show device list to user later
- invalidate sync on sign-out or revoked device

## 9.5 Local token storage

Never store long-lived auth secrets in plain text project folders.

Recommended:

- Windows Credential Manager
- macOS Keychain
- Linux secret store where available

Avoid:

- `.env` inside synced folder
- plain JSON token files beside project files

---

## 10. Sync and versioning safeguards

## 10.1 Start -> upload -> finish is the only valid commit path

All commits, whether from web or sync client, should go through:

```text
state/start -> file upload -> state/finish
```

This ensures:

- no visible final state before upload succeeds
- server remains source of truth
- timeline stays consistent

## 10.2 Idempotent finish

`finish` must be safe to retry.

Why:

- upload may succeed while network dies before client sees success
- sync client may retry after reconnect
- web UI may recover from timeout

Rule:

- calling `finish` twice should produce the same final state, not duplicate history

## 10.3 Checksum verification

Minimum recommendation:

- compute `sha256` for primary artifact before `start`
- send declared size + hash to server
- after upload, verify stored object metadata or re-check object size

Later:

- verify preview hashes too for multi-artifact states

## 10.4 No-change detection

For sync and drafts:

- if the file hash matches the last recorded hash for the same tracked file context, treat as no-op by default

For manual web commit:

- optional warning if same hash as previous state
- user may still choose to commit deliberately

## 10.5 Debounce and autosave protection

Sync client should never commit directly on every file write.

Recommended:

- debounce window: 20â€“30 seconds after last change
- ignore temporary / autosave patterns
- hash only after file activity settles

## 10.6 Local queue and offline spool

If sync is offline:

- keep commit intent locally
- preserve file path, size, hash, timestamp, lane, optional message
- indicate queue length to user

Recommended later:

- local spool/cache for upload-ready artifacts if source file may move before reconnect

## 10.7 Orphan and abandoned upload policy

Possible failures:

- `start` succeeded
- upload never completed
- user closed app
- signed URL expired

Required policy:

- incomplete states should not appear as normal committed timeline items
- mark incomplete states as hidden/pending server-side
- garbage collect abandoned states after TTL
- optionally expose admin or user cleanup path later

## 10.8 Large file durability

Creative files can be large, so the platform should plan for:

- explicit size limits by plan
- resumable or chunked uploads later for very large files
- progress bars with real phase labels
- retry upload without duplicating final states

MVP can start with single PUT, but this limitation should be documented clearly.

---

## 11. Restore-to-desktop safety rules

When desktop restore exists, it must be treated as a safety-critical action.

Rules:

1. Never overwrite a local file silently.
2. Always show destination path before restore.
3. If target exists, offer:
   - replace
   - save as copy
   - cancel
4. Optional safety backup:
   - rename existing local file to `.bak` or timestamped copy before overwrite
5. Show which state is being restored:
   - timestamp
   - commit message
   - source filename

MVP note:

- until desktop restore exists, **download** and **mark current** are enough

---

## 12. Multi-device and concurrent-change policy

This is one of the biggest gaps in earlier docs, so the MVP policy should be explicit.

## 12.1 Multiple devices

Allowed later:

- more than one trusted device may link to the same account

MVP sync rule:

- one folder mapping belongs to one device context
- timeline records source device when possible

## 12.2 Concurrent web + desktop commits

Policy:

- commits are append-only states
- if two commits happen close together, both should survive as separate states
- newest timestamp becomes `current` after finish

Do not use last-write-wins to delete earlier recorded states.

## 12.3 Divergence handling

If two devices evolve work differently, MVP should not pretend to merge them.

Preferred handling:

- both states appear in timeline
- user may assign lanes / lineage later
- no auto-merge

This keeps history honest.

---

## 13. Timeline state machine

```mermaid
flowchart TD
  EmptyProject[EmptyProject] --> FirstCommit[StartFirstCommit]
  FirstCommit --> PendingStart[PendingStart]
  PendingStart --> Uploading[Uploading]
  Uploading --> PendingFinish[PendingFinish]
  PendingFinish --> TimelineReady[TimelineUpdated]
  TimelineReady --> FilterAll[AllLaneView]
  TimelineReady --> FilterLane[LaneFilteredView]
  TimelineReady --> CompareMode[CompareMode]
  TimelineReady --> DownloadAction[DownloadAction]
  TimelineReady --> MarkCurrent[MarkCurrent]
  DesktopLinked[DesktopLinked] --> SyncDetected[ChangeDetected]
  SyncDetected --> SyncUploading[SyncUploading]
  SyncUploading --> SyncFinish[SyncFinish]
  SyncFinish --> TimelineReady
```

---

## 14. MVP project page information architecture

Recommended page sections:

1. **Project header**
2. **Primary CTA strip**
3. **Lane filters**
4. **Timeline list**
5. **Compare surface** (inline side panel or mode)

### Section rules

**Project header**

- title
- description
- visibility
- project URL

**CTA strip**

- `Add first commit` or `Create commit`
- optional `Copy link`

**Lane filters**

- show only when useful
- default `All`

**Timeline list**

- newest first
- cards consistent
- `Current` state visually distinct

**Compare surface**

- hidden until two states are selected

---

## 15. Open questions deferred beyond MVP

These should not block the MVP timeline design:

- true branch graph
- multi-parent merges
- automatic server preview generation for binaries
- multi-file authoring packages as first-class bundled commit unit
- mandatory lineage on every state
- full desktop restore workflow UI

---

## 16. Summary

The project page should become the home of memory by following one clear model:

- one project
- one ordered timeline
- one primary file per state
- optional previews
- optional lanes, tags, lineage
- secure start -> upload -> finish lifecycle
- no silent overwrite, no silent merge, no false â€œsavedâ€ state before finish

That gives Esi a timeline that is:

- understandable for users
- safe for creative files
- compatible with both web commits and future desktop sync
- extensible for lanes, lineage, and collaboration later

