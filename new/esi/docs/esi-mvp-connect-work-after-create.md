# Esi â€” Connect your work after creating a project

**Status:** Product + engineering plan (before heavy build).  
**Related:** `esi-mvp-project-initialization.md` (create flow), `esi-mvp-technical-spec.md` (Phase 1 web commits, Phase 2 desktop).

---

## 1. Why this doc exists

After **General + Configuration** and **Create project**, users land on an empty project. On **GitHub**, the next screen explains how to **link local code to the repo you just created** (`git remote add`, clone URL, push). Designers expect a similar moment: *â€œI made the project on the webâ€”how do I attach whatâ€™s on my machine?â€*

Right now the app creates the container but does not yet run the full â€œfirst commitâ€ flow. This document:

1. Maps **GitHub â†’ Esi** so we donâ€™t reinvent the wrong thing.  
2. Splits work into **small phases** so we ship **less code first** and add power later.  
3. Keeps **one mental anchor**: the **project URL** (like a repo URL).

---

## 2. GitHub after â€œCreate repositoryâ€ (reference)

| GitHub shows | Role |
|--------------|------|
| Repo URL (HTTPS / SSH) | Identity of the project on the web |
| `git clone â€¦` | Get an empty copy locally |
| `git remote add origin â€¦` / `git push -u origin main` | Link **existing** local folder to that web project |

**Esi analogy**

| Esi concept | Role |
|-------------|------|
| **Project URL** (`/projects/{id}` today; later maybe `/p/{owner}/{slug}`) | Bookmark + identity (like repo URL) |
| **First state / commit** | Equivalent of **first push**â€”attaches files to that project |
| **Desktop sync (Phase 2)** | Equivalent of **ongoing git push**â€”folder on disk stays linked |

Design files are not git objects; we donâ€™t need `git` in the product. We **do** need the same **clarity**: *this URL is your project; hereâ€™s how your files get here.*

---

## 3. Design principle: less work, less code

1. **Do not** build a CLI or desktop app in the first slice.  
2. **Do** reuse one screen: **project home** right after create.  
3. **Do** show **copyable project link** + **3 short steps** (mostly copy, one button when ready).  
4. **First real link** = **web upload** creating a state (Phase 1). **Automatic folder link** = Phase 2.

That keeps â€œconnect workâ€ to **documentation + light UI** until the commit API/UI exists.

---

## 4. Phased plan

### Phase A â€” **Now (minimal code)**

**Goal:** User is not staring at a dead end.

- After create, land on project with **`?created=1`** (or equivalent) and a short **â€œProject createdâ€** message.
- Show **Copy project link** (same origin + `/projects/{id}`).
- Static **â€œHow this compares to GitHubâ€** box:
  1. **Bookmark this page** â€” your project lives here (like a repo page).
  2. **Add files** â€” coming next: upload from the browser to create your first **state** (like the first push).
  3. **Later** â€” optional desktop app to watch a folder and sync (like ongoing pushes).

No new APIs.

### Phase B â€” **First real connection (small build)**

**Goal:** â€œSomething happensâ€ â€” files actually attach to the project.

- Implement **Create commit** (or â€œAdd first stateâ€): upload allowed file types â†’ `POST` state + storage per `esi-mvp-technical-spec.md`.
- Replace disabled button with working flow; update Phase A copy to **â€œAdd your first stateâ€** CTA.

This is the **minimum** â€œlink my work to the webâ€ for Phase 1 (browser only).

### Phase C â€” **Deeper parity (optional MVP+)**

- **Public path** copy: `owner_slug / project_slug` when sharing.  
- **Deep link** from email (â€œContinue with project Xâ€).  
- **Unlisted link** that opens project without listing it.

### Phase D â€” **Desktop (Phase 2 product)**

- Installable client: pick folder â†’ project token or OAuth â†’ watch folder â†’ drafts/commits.  
- Same **project id** / URL as anchor; docs can say: *â€œYour folder is linked to this project URL.â€*

---

## 5. Copy deck (product strings)

**Success banner (Phase A)**  
> **Project created.** This page is home for your design historyâ€”like a new repo on GitHub.

**How linking works (short)**  
> On GitHub you run `git remote add` then `push`. Here, your **first upload** (or later, your **sync folder**) attaches files to **this project**. Bookmark the link below.

**Primary CTA when Phase B ships**  
> **Add your first state** â€” upload a file and save a commit.

**Phase 2 teaser**  
> **Watch a folder on your computer** â€” coming later; same project, automatic drafts.

---

## 6. What we intentionally skip early

- Full GitHub-style â€œempty repoâ€ code snippets (git commands) â€” wrong medium for `.ai` / `.3dm`.  
- Per-user SSH keys for design files in MVP.  
- Multiple â€œremotesâ€ per project until collaboration needs it.

---

## 7. Implementation checklist

| Item | Phase |
|------|--------|
| `?created=1` + success strip + copy link | A |
| Project page copy updated to this doc | A |
| States API + upload + Create commit UI | B |
| Public slug URL + share copy | C |
| Desktop sync client | D |

---

## 8. Links

- Create flow spec: `docs/esi-mvp-project-initialization.md`  
- States / files / phases: `docs/esi-mvp-technical-spec.md`  
- State versioning detail: `docs/esi-mvp-state-versioning-restore-and-compare.md` (if present)

---

*End of plan. Build Phase B when ready to turn â€œnothing happensâ€ into real uploads.*

