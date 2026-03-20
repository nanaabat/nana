# Esi MVP â€” State versioning, restore, and compare (planning)

**Purpose:** Plan how â€œstatesâ€ work as reliable file versions for designers, covering restore-after-loss and compare-between-any-two-states, without requiring a desktop sync client in Phase 1.

**Scope note (from** `docs/esi-mvp-technical-spec.md`**):** Phase 1 is **web-only manual commits**. Phase 2 adds a desktop sync client.

---

## 1) Plain-English definitions (what you asked)

### 1.1 â€œSupabase schema + RLS policies for projects and statesâ€

- **Schema**: the database tables/columns we create in Supabase Postgres (e.g., `projects`, `states`, `state_files`).
- **RLS (Row Level Security)**: rules that guarantee users can only read/write rows theyâ€™re allowed to.  
  Example: *you can only insert a state into a project you own; you can only read your own projects; shared/public is explicit later*.

Why it matters: even if someone guesses an API endpoint, RLS blocks cross-user access at the database level.

### 1.2 â€œAPI contract for creating projects + enforcing Free limit server-sideâ€

- **API contract**: the exact request/response format and server checks for endpoints like `POST /api/projects`.
- **Enforcing Free limit server-side**: the server must check â€œdoes this user already have 1 project?â€ before inserting.

Why it matters: UI-only limits can be bypassed; server enforcement is the real protection.

### 1.3 â€œFirst commit flow inside /projects/[id] (what a state contains in MVP)â€

- **First commit flow**: the UI steps to upload a file, add a commit message, and create a â€œstateâ€ that appears in the timeline.
- **What a state contains** (MVP): enough metadata to list it in a timeline and reliably restore it:
  - who created it, when, commit/draft type, message, and **a pointer to the file version in storage**.

### 1.4 Project â†’ State â†’ File (how file types get linked)

- **Project** (Esi) = **Repository** (GitHub). The container. One project can hold many states.
- **State** = a snapshot in that project: draft, iteration, presentation, final, or any commit. Each state can have one or more **files** attached.
- **Linking a file to the project** = adding a **state** and attaching the file to that state. So an InDesign file is â€œinâ€ the project by being the (primary or preview) file of a state; same for .ai, .3dm, .psd, PDF, images.

So: you donâ€™t â€œlink a project to a file type.â€ You create a project, then add states (drafts/commits), and attach whatever supported file type you like to each state. Draft â†’ iteration â†’ presentation â†’ final are just states in the same project; each state can be a different file type if you want (e.g. state 1 = .ai, state 2 = .ai + preview PNG, state 3 = .indd). All of it lives in one project.

---

## 2) The two key scenarios (what the MVP must support)

### Scenario A â€” â€œComputer crash / file lost â†’ restore last state from Esiâ€

**Desired outcome:** Esi is a safe backup for the last committed version.

**Phase 1 (web-only) restore behavior:**
- User opens Esi â†’ chooses project â†’ selects the desired state (usually â€œcurrent/latestâ€).
- Esi provides a **Download** button (signed URL) for the exact file uploaded for that state.
- User downloads and opens it in Illustrator (or other tool).

**Phase 2 (sync client) restore behavior (later):**
- User clicks **Restore to folder**.
- Desktop client downloads the selected state and replaces/creates the file in the userâ€™s chosen working folder (with confirmation).

### Scenario B â€” â€œI hate state 6 â†’ compare state 6 vs state 5 (or state 3)â€

**Desired outcome:** Esi can show â€œwhat changedâ€ between any two selected states.

Reality constraint:
- For design binaries like `.ai`, `.psd`, `.indd`, we **cannot compute a semantic diff** in MVP (unlike code diffs).
- So MVP â€œcompareâ€ should be **visual + metadata**, not â€œlayer-by-layer diffâ€.

**MVP compare behavior:**
- User picks any two states: A and B.
- Esi shows:
  - Side-by-side **previews** (when available; for `.ai` we capture a preview export on commit)
  - Commit messages + timestamps
  - File metadata (size, sha256)
  - Quick actions: Download A, Download B

**Future compare (Phase 2/3 options):**
- Auto-generate previews via server pipeline (convert `.ai` â†’ `.png/.pdf`) where licensing/tech allows.
- Plugin/sync-client assisted compare (export preview on commit).
- Per-file-type diff plugins (Illustrator/PSD) if feasible later.

---

## 3) MVP approach: â€œversioningâ€ = store full file per state

For MVP, treat each committed state as a full snapshot:
- **State** row = the event (â€œcommit happenedâ€) + pointers
- **State file** = the immutable blob that can be re-downloaded any time

This is the only approach that guarantees â€œrestore after lossâ€ without requiring a sync client.

### 3.1 What we store per state (minimum)

**In DB (`states`):**
- `id`, `project_id`, `created_by`, `created_at`
- `state_type` = `"commit"` (Phase 1)
- `commit_message` (required for commit)
- `parent_state_id` (optional but recommended for ordering/lineage)
- `current` boolean (latest pointer for the project)
- `source` = `"web_manual"` (Phase 1)

**In DB (`state_files`):**
- `state_id`
- `storage_path` (where the blob lives in Storage)
- `original_filename`
- `file_size_bytes`
- `sha256` (used for dedupe/no-change rules later)
- `mime_type`

**In Storage (Supabase Storage bucket):**
- The actual uploaded file bytes.

---

## 4) Previews (how compare can be useful in Phase 1)

### 4.1 Preview principle

Comparisons must feel designer-native, meaning: â€œShow me the visual difference quickly.â€

### 4.2 MVP preview strategy (pragmatic)

**What we can preview well in Phase 1:**
- `png`, `jpg`, `pdf` (render/thumbnail in browser)

**What we cannot reliably preview in Phase 1 (without conversion pipeline):**
- `.ai`, `.psd`, `.indd`, `.3dm`

So for MVP compare we standardize on:
- **Images/PDFs**: the uploaded file itself is previewable â†’ side-by-side preview + zoom
- **Design binaries**: we store the original file for restore **and** store a lightweight **preview export** (PNG, or PDF) for visual compare

### 4.3 MVP preview export on commit (recommended)

When committing a non-previewable design file (like `.ai`), the user also uploads a **preview export** created in the design tool:
- **Primary file**: `.ai` (or `.psd`, `.indd`, `.3dm`) for restore
- **Preview file**: `.png` (preferred) or `.pdf` for instant visual comparison

Esi stores both under the same state via multiple `state_files` rows, with a small convention:
- one file marked as the **primary** artifact (restore source)
- one file marked as the **preview** artifact (compare UI)

This keeps Phase 1 honest (no heavy server conversion) while ensuring compare is visually useful for Illustrator and other binaries.

### 4.4 3D files: multi-view preview pack (recommended for MVP)

For `.3dm` (Rhino) and `.rvt` (Revit), a single PNG preview is often not enough to understand changes.  
In MVP, we can support a **manual multi-view preview pack** attached to the same state:

- **Primary file**: the real 3D file (`.3dm` / `.rvt`) for restore
- **Preview pack**: 2â€“4 reference images exported by the user (recommended):
  - `front.png`
  - `back.png`
  - `left.png`
  - `right.png`
  - (optional) `perspective.png`

This is **not too much for MVP** as long as previews are **user-supplied uploads** (no server rendering).  
What *is* too much for MVP is auto-generating these views on the server (headless Rhino/Revit rendering, licensing, heavy infrastructure).

---

## 5) Compare UX (MVP)

### 5.1 Timeline selection model

On `/projects/[id]` timeline:
- Each state row has:
  - **Compare** checkbox/select
  - **Download**
  - (later) **Restore**

Compare panel behavior:
- User selects 2 states â†’ Compare view appears.
- Allow choosing â€œAâ€ and â€œBâ€ explicitly (swap button).

### 5.2 Compare view contents

For A and B:
- Commit message
- Timestamp
- File name
- File size
- sha256 (hidden behind â€œdetailsâ€ in beta if we donâ€™t want to leak too much)
- Preview (if previewable)
- Download button

Optional: a tiny â€œChange hintsâ€ section:
- â€œFile size changed: +12.4 MBâ€
- â€œPreview changedâ€ (if image hash differs)

---

## 6) Restore UX (MVP)

### 6.1 Restore actions

**Phase 1:**
- Primary action: **Download this state**
- Secondary: â€œMark as currentâ€ (optional; purely an Esi pointer)

**Phase 2:**
- â€œRestore to folderâ€ (desktop sync client)

### 6.2 â€œMark as currentâ€ meaning

Changing `states.current = true` affects:
- Which state is shown as â€œCurrentâ€
- Default selection for restore/download

It does **not** overwrite anything on the userâ€™s computer in Phase 1.

---

## 7) API endpoints (MVP contracts)

These align with `docs/esi-mvp-technical-spec.md`:

- `POST /api/projects`
  - Server checks plan limits (Free = 1 project) before inserting.

- `POST /api/state/start`
  - Creates `states` + `state_files`, returns a signed upload URL.

- `POST /api/state/finish`
  - Finalizes and sets `current=true` for the project.

- `GET /api/projects/:projectId/states`
  - Returns timeline states (and preview availability).

- `GET /api/states/:stateId`
  - Returns state + file metadata + signed download URLs.

---

## 8) Security + beta considerations

- **RLS**: users only see their own projects/states unless explicitly shared later.
- **Signed URLs**: downloads should be time-limited; never expose raw bucket paths publicly.
- **Avoid algorithm leakage**: activity UI uses levels; compare UI should avoid exposing too much raw instrumentation.
- **Integrity**: `sha256` lets us prove â€œthis is exactly what you uploadedâ€ and detect duplicates later.

---

## 9) Recommended MVP decisions (what we should do)

These choices are â€œGitHub-inspiredâ€, but adapted for creative binaries where the best â€œdiffâ€ is often visual.

### 9.1 Preview exports in Phase 1 (recommended)

**Decision:** In Phase 1, Esi should support â€œcompareâ€ by storing **preview exports** alongside the primary file.

**Rules:**
- If the committed file is **previewable** (`png/jpg/pdf`): no extra preview is required.
- If the committed file is a **design binary** (`ai/psd/indd/3dm/rvt`):
  - **Restore** requires only the primary file.
  - **Compare** should strongly encourage (and can require) a preview export:
    - 2D binaries: `preview.png` (preferred) or `preview.pdf`
    - 3D binaries: a **multi-view pack** (front/back/left/right, optional perspective)

This keeps MVP lightweight (no server rendering) while giving users meaningful comparisons.

### 9.2 Multi-file per state (recommended)

**Decision:** Allow **multiple files per state** with a simple, explicit role model:
- `primary` = the source-of-truth file to restore (`.ai`, `.3dm`, etc.)
- `preview_*` = images/PDFs used by the compare UI

UX should still feel like â€œone commitâ€:
- â€œUpload main fileâ€
- â€œAdd preview(s) (recommended)â€

### 9.3 Restore semantics (recommended: revert commit)

**Decision:** Support restore as a **new commit** (a â€œrevert commitâ€) once we build timeline actions.

Why this matters for creative work:
- Designers want a *story* (â€œI tried something, reverted, iterated againâ€), not a hidden pointer flip.

Behavior:
- Restoring state X creates a new commit state whose file bytes equal state Xâ€™s primary artifact.
- Commit message template: â€œRestore to state 5â€ (editable)
- Lineage: set `parent_state_id` to the previously current state so the timeline remains linear.

---

## 10) How this becomes a Portfolio view (private vs public)

Esi has two audiences:
- **Private (owner) view**: deep timeline, compare, restore, drafts, internal notes.
- **Public portfolio view**: curated highlights + previews, minimal metadata, no raw files unless explicitly allowed.

### 10.1 Project visibility vs portfolio publishing

Keep two separate concepts:
- **Project visibility** (`private | unlisted | public`): who can see the project page at all.
- **Portfolio publishing** (curation): which states appear as â€œhighlightsâ€ and how theyâ€™re presented.

Even for a public project, the owner should choose what becomes portfolio-grade.

### 10.2 Owner (private) project page

On `/projects/[id]` (owner authenticated):
- Full timeline (all commit states; drafts later)
- Compare any two states
- Restore (revert commit)
- Preview gallery (if previews exist)
- â€œPin / Highlightâ€ action per state (creates portfolio curation)
- Optional tags: `portfolio`, `print-ready`, `handoff`, `v1`, etc.

### 10.3 Public project page (read-only)

For `visibility=public`:
- Show **highlights first** (pinned states) as a â€œstory stripâ€
- Show a simplified timeline (commits only, limited fields)
- Use previews only (images/PDF). Do not show raw hashes, internal device/source, or beta-only metrics.

Downloads:
- Default: **no primary file download** for binaries (protect IP)
- Optional per-state toggle: â€œAllow download of this stateâ€™s primary fileâ€ (later)
- Unlisted projects can be share-by-link without indexing.

### 10.4 Public profile (portfolio)

Add a future route concept:
- `/u/[handle]` (profile)
- Shows a grid of public projects.

Each project card can display:
- Cover image (use latest highlighted preview)
- Title + short description
- â€œLast updatedâ€

### 10.5 Minimal MVP implementation path for portfolio

MVP-friendly approach:
- Add `pinned` (boolean) on `states` *or* a small join table `project_highlights`.
- Public pages render only pinned states + their preview artifacts.
- Keep everything else private.

### 10.6 MVP database shape (small + sufficient)

Keep this minimal. We only need enough to:
- make a project public/unlisted
- curate a few â€œhighlightâ€ states
- render preview images on public pages

**Option A (smallest): `states.pinned`**
- Add to `states`:
  - `pinned boolean default false`
  - `pinned_at timestamptz null` (optional; helps ordering highlights)

Pros:
- simplest to ship
- no extra table

Cons:
- â€œpinnedâ€ is global; if we later want multiple collections (â€œPortfolioâ€, â€œCase studyâ€), weâ€™ll outgrow it.

**Option B (still small, more flexible): `project_highlights` join table**
- New table `project_highlights`:
  - `id uuid pk`
  - `project_id uuid fk`
  - `state_id uuid fk`
  - `position int` (optional ordering)
  - `created_at timestamptz default now()`

Pros:
- flexible curation and ordering
- state stays â€œpureâ€; highlights become a view-layer concept

Cons:
- one extra table + RLS policies

**Recommendation for MVP:** start with **Option A** (`states.pinned`) unless you already know you want ordered â€œcase studiesâ€ quickly.

**Public data rule (important):**
- Public pages should render **preview artifacts only**.
- Primary binary downloads stay private unless explicitly enabled later.

### 10.7 MVP auto-portfolio (â€œSuggested highlightsâ€) algorithm

Portfolio publishing can be:
- **Manual**: the user pins/highlights states themselves.
- **Generated from commits**: Esi suggests a â€œbest-ofâ€ set from the projectâ€™s commit history.

In MVP, we should do the simplest, explainable version: a small scoring system that prefers
**visual preview availability**, **intentional commit messages**, and **recency**.

#### Inputs we can trust in MVP

For each **commit** state:
- `created_at`
- `commit_message` (text signal)
- presence of preview artifacts:
  - 2D: `preview.png` / `preview.pdf`
  - 3D: multi-view pack (front/back/left/right, optional perspective)
- file metadata (`file_size_bytes`, `sha256`)
- whether the state is a **revert commit** (restore-to-older)

#### Scoring rule (MVP)

Compute a score per commit:
- **+3** if there is a 2D preview artifact
- **+4** if there is a 3D multi-view preview pack
- **+2** if the commit message contains a â€œmilestoneâ€ keyword:
  - `final`, `handoff`, `print`, `release`, `v1`, `v2`, `client` (case-insensitive)
- **+1** if the commit is recent (last 30 days)
- **-2** if itâ€™s a revert commit (still part of the timeline; less likely as a public highlight)

Then select highlights:
- Take the **top N = 6** commits by score
- Always include:
  - the **first commit**
  - the **latest commit**
  - (if these arenâ€™t already in the top N)

#### Output and UX rules

- Render suggestions as **â€œSuggested highlightsâ€** (not auto-published).
- User can **Accept all**, **Pin**, **Unpin**, and reorder later.
- Suggested pins should be distinguishable from manual pins:
  - optional field: `pinned_source = "auto" | "manual"`
  - optional field: `highlight_reason` (short string for UI like â€œHas previewâ€ / â€œMilestone messageâ€)

This gives a designer-native portfolio path without claiming we can â€œdiffâ€ `.ai` or `.3dm`.

---

## 11) Beta/MVP plan translation (Free vs Plus vs Pro)

We should keep plan differences **simple and defensible** in beta:
- storage + limits (projects, states, file size)
- portfolio visibility + sharing controls
- advanced compare and collaboration later

Below is a clean MVP mapping that fits the current plan limits (`lib/constants/plans.ts`) and the portfolio model above.

### 11.1 Free

- **Projects**: 5
- **States per project**: 5
- **Max file size**: 75MB
- **Portfolio**:
  - Can pin up to **2 highlights** per project
  - **Unlisted-only** sharing in beta (no public indexing)
  - Public/unlisted pages show **previews only**; no primary downloads
- **Auto-portfolio**: â€œSuggested highlightsâ€ enabled, but capped to the Free highlight limit

### 11.2 Plus

- **Projects**: 3
- **States per project**: 60
- **Max file size**: 500MB
- **Portfolio**:
  - Up to **8 highlights** per project
  - Can set projects **public** (profile + project pages)
  - Can enable **downloads for preview artifacts** (images/PDFs). Primary binary downloads remain opt-in later.
- **Auto-portfolio**: same algorithm, higher highlight cap + better ordering controls

### 11.3 Pro

- **Projects**: 10
- **States per project**: 1000
- **Max file size**: 2GB
- **Portfolio**:
  - Up to **30 highlights** per project
  - â€œPortfolio collectionsâ€ (future): multiple sets (Portfolio / Case study / Client review)
  - Stronger sharing controls (future): passworded shares, expiration, watermarking
- **Auto-portfolio**: same algorithm + optional future â€œsmarterâ€ heuristics (without exposing internals)

### 11.4 Notes on beta constraints

- Keep the algorithm opaque enough to avoid gaming:
  - donâ€™t show exact scores publicly
  - show human reasons (â€œHas previewâ€, â€œMilestone messageâ€, â€œRecentâ€) instead of thresholds
- Donâ€™t over-segment early: the primary paid value should come from **limits + convenience** first.


