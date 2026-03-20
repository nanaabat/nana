# Esi â€” Project memory and sync planning index

**Status:** Planning set complete; **desktop Electron app is not in this repo** â€” start at **[esi-desktop-index.md](./esi-desktop-index.md)** for truth vs spec.  
**Purpose:** Provide one index for all planning documents related to **project memory**, **timeline**, **desktop sync**, **folder-linked commits**, **security**, **manifests**, **previews**, and **restore**.

---

## 1. Feature scope this planning set covers

This planning set covers the full feature direction for:

- project initialization leading into memory
- web commits and timeline
- desktop-linked folder workflow
- manifest-based state versioning
- preview strategy
- device trust and auth
- restore and compare
- public/private exposure of memory artifacts
- multi-device divergence policy

This is the intended planning boundary for the feature:

> â€œA project becomes a memory system for creative work, first on web, then from a linked desktop folder.â€

---

## 2. Doc map by topic

### Platform / feature overview

- `esi-mvp-how-projects-work-on-the-platform.md`
- `esi-mvp-project-memory-sync-master-roadmap.md`

### Create project -> memory bridge

- `esi-mvp-project-initialization.md`
- `esi-mvp-connect-work-after-create.md`
- `esi-desktop-learnings-last-2-days.md`

### Timeline / state memory

- `esi-mvp-project-timeline-security-and-sync.md`
- `esi-mvp-state-versioning-restore-and-compare.md`
- `esi-mvp-web-ui-state-machine.md`

### Desktop sync / commit behavior

- **`esi-desktop-index.md`** â€” hub + rebuild checklist (read first).
- `esi-mvp-sync-client-state-machine.md`
- `esi-desktop-contract.md` (stub â†’ canonical doc)
- `esi-desktop-contract.md` (stub â†’ canonical doc)

### Folder-linked and manifest model

- `esi-mvp-folder-linked-commits-and-manifest-versioning.md`
- `esi-mvp-manifest-schema-and-storage-references.md`

### Security / auth / trust

- `esi-begin-and-beta-auth-plan.md`
- `esi-desktop-contract.md`
- `esi-desktop-contract.md`

### Structure / organization

- `esi-mvp-lanes-tags-lineage-data-model.md`
- `esi-mvp-multi-device-divergence-and-conflict-policy.md`

### Sharing / exposure

- `esi-mvp-activity-and-sharing-design.md`
- `esi-mvp-private-public-exposure-for-memory-previews-and-files.md`

---

## 3. What is now decided

These are now explicitly planned and should be treated as settled unless changed intentionally later:

- one project -> one ordered timeline first
- state history is immutable
- current pointer moves; history remains
- web commits exist before full desktop sync
- folder is the desktop source of truth
- state is the memory unit
- manifest represents the logical full folder snapshot
- changed-files-only upload is the preferred physical model
- previews are assistive, not authoritative
- desktop commit prompts are preferred over noisy auto-commit
- manifests stay private by default
- raw source downloads are protected by default
- multi-device divergence is append-only, not auto-merged

---

## 4. What is intentionally deferred beyond this planning set

These are **not unplanned**; they are simply outside the current feature boundary:

- full collaboration branching/merging
- server-side rendering for proprietary design formats
- advanced public portfolio curation systems
- multiple linked folders per project
- semantic diff for creative binaries

So â€œplanning completeâ€ here means:

- the feature itself is specified enough to build in phases
- larger adjacent features remain separate future planning areas

---

## 5. Recommended reading order

If someone new joins the project, the fastest order is:

1. `esi-mvp-how-projects-work-on-the-platform.md`
2. `esi-mvp-project-memory-sync-master-roadmap.md`
3. `esi-mvp-project-timeline-security-and-sync.md`
4. `esi-mvp-folder-linked-commits-and-manifest-versioning.md`
5. `esi-mvp-manifest-schema-and-storage-references.md`
6. `esi-mvp-sync-client-state-machine.md`
7. the supporting docs by specialty

---

## 6. Implementation status

### Desktop client (historical feature set â€” **spec only** until a client repo ships again)

| Feature | Last known spec / build |
|---------|-------------------------|
| Electron app for Windows | Described in [esi-desktop-contract.md](./esi-desktop-contract.md); **not in this repo** |
| Browser-based sign-in with token exchange | Same; **web routes optional** today |
| Project pairing via web codes | Same |
| Folder watching with change detection | Same |
| Manual commit flow from desktop | Same |
| bubble sidecar (floating widget) | Same |
| Quick commit from sidecar | Same |
| Project notes from sidecar | Same |
| Auto-updates (silent background) | [esi-desktop-operations.md](./esi-desktop-operations.md) |
| Version picker with time-machine codenames | Same |
| Single instance lock | Same |
| OS secure token storage | Same |

### Version codenames

| Series | Codename |
|--------|----------|
| 0.1.x | Moment |
| 0.2.x | Echo |
| 0.3.x | Trace |
| 0.4.x | Snapshot |
| 0.5.x | Memory |
| 1.0.x | Chronicle |

### Still pending

| Feature | Status |
|---------|--------|
| Offline queue for commits | â³ Deferred |
| Auto-commit mode | â³ Deferred |
| Multiple folders per project | â³ Deferred |
| macOS/Linux builds | â³ Deferred |

Start at **[esi-desktop-index.md](./esi-desktop-index.md)**, then **`esi-desktop-contract.md`** and **`esi-desktop-operations.md`**.

---

## 7. Build readiness

This planning set is now complete enough to support phased implementation of:

- web memory flow
- desktop folder linking
- desktop commit prompts
- manifest-backed sync
- safe restore design
- preview-assisted compare

---

## 8. Summary

For this feature, planning is now complete enough to move from:

- â€œWhat should this do?â€

to:

- â€œWhich phase do we build next?â€

This index is the top-level map for that work.

