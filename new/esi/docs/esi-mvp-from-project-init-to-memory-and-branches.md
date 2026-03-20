# From project initialization to memory & branches (planning only)

**Status:** Planning â€” **no implementation commitment in this doc.**  
**Why this exists:** Today, **project initialization** creates a container on the server, but there is **no product link** yet to **commits**, **persistent memory**, or **separate creative streams** (3D vs 2D vs presentation). This document names that gap and frames what â€œlinkingâ€ should meanâ€”especially one **architect POC** and how **other creatives** might differ.

**Related:** `esi-mvp-how-projects-work-on-the-platform.md`, `esi-desktop-learnings-last-2-days.md` (**step-by-step: desktop + memory**), `esi-mvp-project-timeline-security-and-sync.md` (**project-page IA + safeguards**), `esi-mvp-lanes-tags-lineage-data-model.md` (**data shape for streams + handoffs**), `esi-mvp-connect-work-after-create.md`, `esi-mvp-state-versioning-restore-and-compare.md`, `esi-mvp-technical-spec.md` (Phase 3 = collab branching).

---

## 1. The gap today (honest)

| Step | What happens now | What users expect |
|------|------------------|-------------------|
| Initialize project | Row in `projects` + nice form + project URL | â€œMy work has a home.â€ |
| Next | **Nothing wired** â€” no upload, no state, no timeline | â€œI can commit after each update and Esi remembers.â€ |

So **initialization does not yet link to anything executable**. The missing link is not another form fieldâ€”it is the **commit pipeline**: *this project id â†’ new state â†’ file(s) in storage â†’ appears on timeline*. Until that exists, â€œprojectâ€ and â€œmemoryâ€ are disconnected.

**Planning principle:** Treat **first commit** as the moment the project becomes *real* on the platform; initialization is **registration**, commit is **binding work to memory**.

---

## 2. What â€œlinkingâ€ should mean (contract)

1. **Project** = stable id (container).
2. **Every commit** = `state` row with `project_id` + timestamp + message + attached files.
3. **Memory** = ordered history of states for that project (timeline). No commit â†’ empty memory.

Optional later:

4. **Branch / lane** = way to separate parallel streams inside the *same* project (see Â§5).
5. **Derived work** = metadata or parent pointer: â€œthis Illustrator state came from this Rhino stateâ€ (handoff, not duplicate universe).

Nothing here requires code in this docâ€”only agreement on what weâ€™re building toward.

---

## 3. â€œCommit after every updateâ€ (behavior intent)

- **User story:** After meaningful change in Rhino / Illustrator / InDesign, user **records** that moment on Esi so they can **restore** or **compare** later.
- **Phase 1 (web):** Manual: open project â†’ upload file â†’ message â†’ save state. Slow but honest.
- **Phase 2 (desktop):** Watch folder or explicit â€œpush to Esiâ€ so commits align with disk saves without living in the browser.

**Memory** = append-only history of those states (with restore/compare as already planned in state-versioning doc).

---

## 4. One proof of concept: architect workflow (3D â†’ 2D â†’ presentation)

This is **one** narrative to prove the modelâ€”not the only workflow on Esi.

| Stream (conceptual) | Typical tools | Role in the story |
|---------------------|---------------|-------------------|
| **3D / massing / model** | Rhino (.3dm), etc. | Source geometry / spatial truth. |
| **2D / drawing / graphics** | Illustrator (.ai), etc. | Plans, diagrams, graphics **derived from** or **aligned with** 3D. |
| **Presentation / layout** | InDesign (.indd), PowerPoint, PDF | Story for client / jury / team. |

**Creative reality:** work does not happen in one straight line. 3D might update after a 2D iteration; presentation might fork. So we need a model that allows:

- **Parallel tracks** (3D moving while 2D catches up).
- **Handoff** (â€œthis .ai milestone relates to that .3dm milestoneâ€).
- **Presentation as its own rhythm** (slides that summarize multiple modeling passes).

This maps poorly to a **single linear list** if we want clarity. Hence **branches or lanes** (Â§5).

---

## 5. Branches vs lanes (terminology for planning)

**Git-style branch:** diverge from a point, merge laterâ€”fits **collaboration** (Phase 3 in technical spec).

**Creative â€œlanesâ€ (this docâ€™s focus):** separate **streams of intent** inside one project:

- **Lane: Model** â€” Rhino commits.
- **Lane: Drawings** â€” Illustrator commits.
- **Lane: Deck** â€” InDesign / PPT commits.

A commit **belongs to one primary lane** (tag or foreign key to `lane_id` later). Cross-lane relationships can be **links** (â€œderived_from_state_idâ€ or human-readable note in message).

**Architect POC (minimal viable story):**

1. User creates project â€œPavilion 2026.â€
2. **Lane Model:** commits v1, v2, v3 .3dm as design evolves.
3. **Lane Drawings:** after v2 model, commits .ai plan set; optional link â€œfrom state Model-v2.â€
4. **Lane Deck:** commits .indd for midreview; may reference multiple model states in README/message.

**Not decided in planning:** whether lanes are **hard branches** (separate timelines) or **one timeline with filters/tags**. UX tradeoff: branches = clearer separation; single timeline + tags = simpler Phase 1.

**Recommendation for sequencing:**

- **Phase 1:** One linear timeline per project + **optional tag** on state: `lane` or `discipline` enum (`model` | `2d` | `presentation` | `other`). Filters in UI. Cheap, proves architect POC without schema explosion.
- **Phase 1.5+:** Explicit **lanes** or **parent_state_id** for handoffs when pain appears.
- **Phase 3:** True **collab branches** (two people) may compose with lanes or stay orthogonal.

---

## 6. Many creatives, many lane patterns (not one size)

The architect **3D â†’ 2D â†’ deck** pattern is a **template**, not universal.

| Discipline | Example lane pattern (illustrative) |
|------------|-------------------------------------|
| Architect | Model â†’ drawings â†’ presentation (above). |
| Fashion | Sketch â†’ CAD / flat â†’ tech pack â†’ lookbook. |
| Motion | Storyboard â†’ animatic â†’ grade / deliverable. |
| Brand | Strategy doc â†’ identity system â†’ guidelines PDF. |
| Product | CAD â†’ CMF â†’ packaging. |

**Platform implication:** lanes should be **configurable or templated** per project (e.g. â€œstart from Architect templateâ€ pre-creates lane labels) rather than hard-coding Rhino/Illustrator/InDesign only. File whitelist already supports multiple types; **semantics** are project-level.

---

## 7. What to decide before build (checklist)

1. **MVP timeline:** Single list first, or lanes from day one?
2. **Lane representation:** Tag on state vs `lanes` table vs branch graph.
3. **Handoff:** Required for POC or â€œmessage onlyâ€ in v1?
4. **PowerPoint:** `.pptx` in whitelist vs export-to-PDF-only for MVP?
5. **Activity heatmap:** Count commits per lane later, or stay aggregate?

---

## 8. Summary

- **Today:** Initialization creates a **project record** but does **not** connect to **commits** or **memory**â€”thatâ€™s the next build slice.
- **Target link:** `project_id` on every state; files on states; timeline = memory.
- **Architect POC:** Three conceptual streams (3D, 2D, presentation) with optional cross-links; proves handoff-heavy workflows.
- **Broader product:** Same mechanism, different **lane templates** per creative field.

---

*Planning stage â€” no code. When ready to implement, start with first commit + single timeline + optional lane tag; evolve to full lanes/branches as usage demands.*

