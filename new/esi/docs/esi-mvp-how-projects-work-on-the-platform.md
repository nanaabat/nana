# How projects work on the Esi platform

**Purpose:** Single planning view of **what a project is**, how it ties to **auth**, **states**, **files**, **activity**, and **sharing**â€”and whatâ€™s built vs next.  
**Audience:** Product, design, engineering.

---

## 1. One-sentence model

A **project** is a **private container (â€œworldâ€)** on Esi: everything you saveâ€”**states** (snapshots in time) and **files** attached to those statesâ€”lives **inside** that project. The platform is **multi-tenant**: each signed-in user has their own projects; nothing mixes between accounts.

---

## 2. Project vs repo (mental model)

| GitHub | Esi |
|--------|-----|
| Repository | **Project** |
| Commit | **State** (commit-type in Phase 1) |
| Push / file tree at commit | **Files on that state** (upload) |
| Repo URL | **Project URL** (today `/projects/{id}`; later public `owner_slug/slug`) |

Creating a project does **not** upload files yetâ€”it creates the **empty world**. The first **state + upload** is the analogue of the **first push**.

---

## 3. Platform layers (how it stacks)

```
â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
â”‚  Account (Supabase Auth)                                     â”‚
â”‚    â””â”€â”€ owns many Projects                                    â”‚
â”‚          â””â”€â”€ each Project has a Timeline of States         â”‚
â”‚                â””â”€â”€ each State can attach Files (storage)    â”‚
â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
```

| Layer | Role on platform |
|-------|------------------|
| **Account** | Identity; `owner_id` on every project row. Row Level Security (RLS) ensures users only see their data. |
| **Project** | Title, description, visibility, license, design README, URL slug. Plan limits (e.g. Free: N projects). |
| **State** | A point on the timeline: draft or commit. Phase 1 focuses on **manual commits** from the web. |
| **Files** | Stored in object storage; metadata in `state_files`. Whitelisted design formats (.ai, .indd, .3dm, â€¦). |

---

## 4. User journey (end-to-end)

1. **Sign in** â†’ Dashboard / Projects.
2. **Create project** (`/projects/new`) â€” General + Configuration â†’ **POST** persists project.
3. **Project home** (`/projects/{id}`) â€” bookmark, copy link, **next: add first state** (when built).
4. **Create commit** (Phase 1 build) â€” upload file(s), message â†’ new **state** + **files** â†’ timeline grows.
5. **Activity** â€” Dashboard heatmap reflects **commits** and **project creation** (light signal that you â€œstartedâ€ something).
6. **Share** (later) â€” unlisted/public links, viewer access per `esi-mvp-activity-and-sharing-design.md`.

---

## 5. Where projects show up in the product

| Surface | Behavior |
|---------|----------|
| **Projects list** | All projects for the logged-in user. |
| **Dashboard** | Plan strip, **activity** (heatmap), entry to create project. |
| **Project page** | Single project hub; timeline + create commit (when implemented). |
| **Activity API** | Aggregates **states** (commits) + **project creations** for account-level heatmap. |

---

## 6. Build status (honest snapshot)

| Capability | Status |
|------------|--------|
| Create / list / delete project (web) | **Shipped** (with DB migrations). |
| Project metadata (slug, README, license, visibility) | **Shipped** (schema + form). |
| Post-create â€œconnect your workâ€ copy + link | **Shipped** (light UX). |
| **Create commit** + upload + timeline | **Planned** â€” unlocks real file â†” platform link. |
| Desktop folder sync | **Phase 2** â€” same project, same API. |
| Collaboration / branching | **Phase 3**. |

---

## 7. Decisions to keep aligned

1. **Activity definition** â€” Primary signal = **state creation**; **project creation** counts for onboarding visibility on the heatmap. Documented in code + activity design (may diverge slightly from older â€œstates onlyâ€ copy in sharing docâ€”update that doc if we want strict consistency).
2. **Single source of truth for files** â€” Always **states**; no orphan files without a state.
3. **Public discovery** â€” `owner_slug` / `slug` prepared in DB; routing and SEO can follow.

---

## 8. Related documents

| Topic | Doc |
|-------|-----|
| Create flow (General / Configuration) | `esi-mvp-project-initialization.md` |
| After create â†’ linking work (GitHub analogy, phases) | `esi-mvp-connect-work-after-create.md` |
| Init â†’ memory, commits, lanes/branches (architect POC + other creatives) | `esi-mvp-from-project-init-to-memory-and-branches.md` |
| **Full activity chain** (create project â†’ desktop work â†’ memory per state) | `esi-desktop-learnings-last-2-days.md` |
| **Workflows + algorithms** (smooth paths, pseudocode, failures) | `esi-mvp-workflows-and-algorithms-detailed-plan.md` |
| **Timeline / security / sync design** (project page IA + safeguards) | `esi-mvp-project-timeline-security-and-sync.md` |
| **Folder-linked commits + manifest versioning** | `esi-mvp-folder-linked-commits-and-manifest-versioning.md` |
| **Manifest schema + storage references** | `esi-mvp-manifest-schema-and-storage-references.md` |
| **Desktop folder pairing + tracked-file rules** | `esi-desktop-contract.md` |
| **Desktop auth + device trust** | `esi-desktop-contract.md` |
| **Desktop-to-web auth handoff** | `esi-desktop-contract.md` |
| **Desktop commit prompts + auto-preview** | `esi-desktop-contract.md` |
| **Master roadmap** (full sequence) | `esi-mvp-project-memory-sync-master-roadmap.md` |
| **Planning completion index** | `esi-mvp-project-memory-and-sync-planning-index.md` |
| **Lanes / tags / lineage data model** | `esi-mvp-lanes-tags-lineage-data-model.md` |
| **Multi-device divergence + conflict policy** | `esi-mvp-multi-device-divergence-and-conflict-policy.md` |
| **Web UI state machine** (browser commit flow states + transitions) | `esi-mvp-web-ui-state-machine.md` |
| **Sync client state machine** (folder link, debounce, queue, retry) | `esi-mvp-sync-client-state-machine.md` |
| Schema, APIs, phases | `esi-mvp-technical-spec.md` |
| Activity heatmap, sharing, empty states | `esi-mvp-activity-and-sharing-design.md` |
| **Private/public exposure for memory + files** | `esi-mvp-private-public-exposure-for-memory-previews-and-files.md` |
| State versioning, restore, compare | `esi-mvp-state-versioning-restore-and-compare.md` (if present) |
| Supabase setup | `esi-supabase-setup.md` |

---

## 9. Remaining planning outside this feature

1. **Billing / limits** â€” storage caps, retention, and plan enforcement.  
2. **Collaboration beyond single-owner MVP** â€” shared editing, permissions, and review workflows.  
3. **Advanced public portfolio experiences** â€” curated storytelling beyond memory/timeline basics.

---

*Use this doc to onboard teammates and to decide what to build next; use `esi-mvp-project-memory-and-sync-planning-index.md` as the completion map for this feature set.*

