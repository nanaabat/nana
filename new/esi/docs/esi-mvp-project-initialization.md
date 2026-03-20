# Esi MVP â€” Project initialization (spec before code)

**Status:** Product and UX specification. Implementation should follow this document; code comes after alignment on these points.

**Related:** **`docs/esi-mvp-how-projects-work-on-the-platform.md`** (hub: project on the platform), `docs/esi-mvp-state-versioning-restore-and-compare.md` (project â†’ state â†’ file), `docs/esi-mvp-technical-spec.md` (schema direction).

---

## 1. Why this exists

GitHub calls it **â€œCreate a new repository.â€** Esi calls it **creating a project** (a **world**): the container where all **states** (drafts and commits) and linked files (Illustrator, InDesign, Rhino, etc.) will live. This step does **not** upload design files yetâ€”that happens when users add **states** after the project exists.

Initialization should feel familiar to anyone who has created a repo: clear **General** vs **Configuration** sections, required fields marked with `*`, and a single primary action to finish.

---

## 2. Where it lives in the product

- **Dedicated page** (not only a modal): e.g. `/projects/new` so the flow has room for the same depth as GitHubâ€™s full-page create flow.
- Entry points: Dashboard and Projects list (â€œCreate projectâ€ / â€œInitialize projectâ€) link to this page.
- After success: redirect to the project home (`/projects/[id]`) where timeline and commits will be built next. **What happens next** (linking work like GitHubâ€™s â€œpush to new repoâ€) is planned in **`docs/esi-mvp-connect-work-after-create.md`** â€” keep that screen light until the first-upload flow ships.

---

## 3. Section 1 â€” General

| Element | Purpose |
|--------|---------|
| **Owner** * | Who owns the project. Shown as **public handle / username** (derived from accountâ€”e.g. OAuth username or email local-part), **not** the internal UUID `owner_id`. This is what appears before the slash in the public path. |
| **Project name** * | Human title; also drives a **URL-safe slug** (like a repo name). Short, memorable names encouraged; optional name suggestion (e.g. â€œHow about â€¦?â€). |
| **Public path preview** | When visibility is or will be public, show how others find the project: **`{owner_slug} / {project_slug}`** (same mental model as `github.com/username/repo-name`). Exact routing can evolve; the spec is: **username-of-owner / project-name** for discovery. |
| **Description** | Short summary for cards and listings. **Word limit** (not only character limit)â€”e.g. max **200 words**â€”so copy stays scannable. Show live count: â€œX / 200 wordsâ€. |

---

## 4. Section 2 â€” Configuration

| Element | Purpose |
|--------|---------|
| **Choose visibility** * | Who can see (and later contribute to) the project: **Private**, **Unlisted** (link-only), **Public**. Copy should mirror GitHubâ€™s clarity: â€œChoose who can see and commit to this projectâ€ (adapt â€œcommitâ€ to design language if needed). |
| **Start with a template** | Design-oriented presets (not code templates): e.g. *No template*, *Portfolio showcase*, *Client handoff*, *Studio / research*, *Competition / pitch*. Pre-fills or structures optional README/contextâ€”not file generation in MVP unless trivial. |
| **Design README** | GitHubâ€™s README is for tech docs. Esiâ€™s README is for **design context**: intent, audience, constraints, references. Optional toggle or section: â€œWhat should someone know when they open this project?â€ Rich text or markdown later; plain text in MVP is fine. |
| **License** | Same *slot* as GitHubâ€™s license, with **design-appropriate** options: e.g. *No license*, *All rights reserved*, *CC BY*, *CC BY-NC*, *CC BY-SA*, *CC0*. Explains how others may use shared work when the project is public. |
| **Other helpful design fields (optional / phased)** | Ideas to add over time: primary tools (InDesign, Rhino, â€¦), discipline tags, client-visible vs internal notes, cover image for portfolio. Not all required for first ship. |

---

## 5. Primary action

- Single prominent **Create project** button (GitHub uses green â€œCreate repositoryâ€; Esi can use brand accent or success green).
- **Cancel** returns to Projects or previous page.

---

## 6. Data the server should persist (conceptual)

When the user submits, store at minimum:

- Internal **owner_id** (UUID) for RLS and ownershipâ€”unchanged.
- **owner_slug** (or equivalent): stable public handle segment for URLs and display.
- **slug**: URL segment for this project, unique **per owner**.
- **title**, **description**, **visibility**.
- **license** (string key), **readme** (design README body), **template_key** (if template chosen).

Enforce **plan limits** server-side (e.g. Free: max N projects per user).

---

## 7. Errors and setup

If the database is not migrated (e.g. missing `projects` table or new columns), the UI should explain **whatâ€™s happening** and point to **Supabase SQL Editor** and the migration fileâ€”without assuming the user is technical enough to infer from a raw DB error.

---

## 8. What this page does *not* do (yet)

- Does not upload `.ai`, `.indd`, `.3dm`, etc. That is **Create state / commit** on the project timeline.
- Does not replace **profiles** or global username uniqueness policy long-term; MVP may derive handle from email/OAuth until a dedicated profile + handle system exists.

---

## 9. Implementation order (after this doc)

1. Run / extend Supabase migrations for `projects` columns above.  
2. `POST /api/projects` accepts extended body; validates word count and slug uniqueness per owner.  
3. Build `/projects/new` page matching Sections 3â€“4.  
4. Point Dashboard and Projects list to `/projects/new`; retire or slim modal-only flow.

---

## 10. Further considerations (design, product, ops)

### UX & clarity
- **Differentiate states** â€” â€œNo projects yetâ€ vs â€œdatabase not set upâ€ vs â€œsession expiredâ€ so users donâ€™t assume the app is broken when itâ€™s configuration or auth.
- **Slug collisions** â€” If two projects would share the same slug for one owner, auto-suffix (`name`, `name-2`) and show the final public path before submit.
- **Rename after publish** â€” Decide whether title/slug can change when public (breaks bookmarks); if yes, redirects or â€œformerly at â€¦â€ messaging.
- **Mobile** â€” Long create form: sticky footer with primary action; large tap targets for visibility / template / license.

### Trust & legal
- **License helper text** â€” One line under the license dropdown in plain English (e.g. what CC BY means for a designer).
- **Visibility copy** â€” One line each for Private / Unlisted / Public: who can find it, indexing, profile listing.

### Design-specific
- **Template = real behavior** â€” Define what changes per template (prefill README, suggested tags, or placeholder only until later).
- **Description vs README** â€” Description = short card blurb; README = longer design storyâ€”avoid duplicating the same text.
- **Tools / discipline (later)** â€” Optional â€œprimary toolsâ€ or tags (Rhino, InDesign, â€¦) for search and portfolio.

### Discovery & sharing
- **Profile + handle** â€” How public projects appear under a handle; plan for globally unique handles vs MVP email-derived slugs.
- **Social preview** â€” OG image/title when sharing a public project link.
- **Revoking public** â€” Old links: 404 vs â€œthis project is now private.â€

### Access & safety
- **RLS** â€” All project fields editable only by owner; public read only when visibility allows.
- **Abuse** â€” Rate limits on project creation; reserved slugs if URLs are global.

### Onboarding
- **After first project** â€” Clear CTA: â€œAdd your first state (commit)â€ so project â†’ state â†’ file is obvious.
- **Sensible defaults** â€” Private, no license, no template so casual users arenâ€™t blocked.

### Analytics & growth
- **Funnel** â€” Started vs completed create; drop-off at optional blocks (license, README).
- **At project limit** â€” Explicit path: upgrade vs delete a project.

### Accessibility & i18n
- **Errors tied to fields** â€” Screen readerâ€“friendly validation.
- **Future locales** â€” Longer labels (e.g. German) and RTL may affect layout.

### Operations
- **Migration order** â€” Document SQL order; backfill `slug` / `owner_slug` before strict NOT NULL / unique constraints.
- **Export (later)** â€” Project metadata export for designersâ€™ own records.

---

*End of specification. Code and migrations should implement the above.*

