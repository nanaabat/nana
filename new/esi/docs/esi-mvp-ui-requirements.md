# Esi MVP â€” UI Requirements & Screen Spec

**Purpose:** Define UI first so backend and components stay aligned. All layouts and behavior are driven by this doc. Reference images from our planning are called out by number (Image 1, Image 2, Image 3).

---

## 1. Reference Images (What Weâ€™re Matching)

| Ref | Description | Use in Esi |
|-----|-------------|------------|
| **Image 1** | Dark dashboard: left sidebar (user + plan, Overview, Settings, Members, Usage & Billing), main area with plan cards (Pro+, Ultra, Pro current), large usage number, activity heatmap (calendar grid), stats row (Most Active Month/Day, Longest Streak, Current Streak), then content section with tabs and project/publication cards. | **App shell**, **Dashboard (Overview)**, **Plan cards**, **Activity heatmap**, **Projects list**. |
| **Image 2** | Same dark theme: top = big metric + filter tabs (All / Tab / Agent), activity heatmap, stats + legend (Fewer â†’ More). Middle = tabs (Publications, Stacks, Followers). Bottom = grid of cards (cover image, title, date, author). | **Activity section layout**, **Project cards grid**, **Public portfolio** style. |
| **Image 3** | Dark full-screen hero: centered circle glow, headline â€œLetâ€™s build something.â€, single input bar with placeholder â€œMake anythingâ€¦â€ and icons (+, grid, accent lightning, camera, audio, mic). Accent purple ~#7749F8. | **Landing hero**, **accent color**, **central CTA bar** feel. |

We are **inspired by** these, not copying them. Esi uses its own copy, structure, and product terms (projects, states, commits, timeline).

---

## 2. Global Design Requirements

### 2.1 Theme

- **Mode:** Dark only (default).
- **Background:** Very dark gray / near-black (e.g. #0f0f0fâ€“#1a1a1a).
- **Surface:** Slightly lighter panels/cards for hierarchy (e.g. #252525â€“#2a2a2a).
- **Text:** High contrast. Primary white/light gray; secondary muted gray.
- **Accent:** Single accent for primary actions and key UI (reference: Image 3 purple, e.g. #7749F8 or #6366F1). Use sparingly.
- **Activity heatmap:** Green scale (light = fewer, bright = more), like Image 1/2.

### 2.2 Typography

- **Style:** Clean sans-serif (e.g. Inter or similar to Cursor).
- **Headings:** Bold, clear hierarchy (page title > section > card title).
- **Body:** Regular weight, comfortable line height. No playful or decorative fonts.

### 2.3 Voice

- Direct, minimal, infrastructural.
- Verbs: Initialize, Create commit, Restore, Share, etc.
- No playful or vague marketing copy in the app UI.

---

## 3. App Shell (Logged-In Experience)

**Reference:** Image 1 â€” left sidebar + top bar + main content.

### 3.1 Left Sidebar (Always Visible)

- **Top block**
  - User display name (or email if no name).
  - Current plan badge: **Free** | **Plus** | **Pro**.
  - Optional: email in smaller type.
- **Nav items**
  - **Overview** â€” dashboard home (default).
  - **Projects** â€” list of all projects.
  - **Activity** â€” same heatmap/stats as dashboard, can be dedicated page or same as Overview.
  - **Billing & Plan** â€” plan cards, usage, upgrade.
  - **Settings** â€” account/settings (minimal in MVP).
- **Bottom**
  - Help / Contact / Docs (links).

### 3.2 Top Bar

- **Left:** Current page title (e.g. â€œOverviewâ€, â€œProjectsâ€, â€œThesis Worldâ€).
- **Right:** Optional global actions:
  - Command palette trigger (e.g. âŒ˜K) â€” **Phase 1:** can be â€œCreate commitâ€ shortcut.
  - User avatar/menu (sign out, settings).

### 3.3 Main Content Area

- Full-height remaining space. No second sidebar unless on a page that needs it (e.g. project timeline has a left filter panel).
- Padding and max-width for readability; content can be full-bleed for timelines.

**Requirement:** Every logged-in screen (Dashboard, Projects, Project timeline, Billing, Settings) uses this shell. Only landing, auth, and public share pages do not.

---

## 4. Dashboard (Overview)

**Reference:** Image 1 (plan cards + usage + heatmap + content); Image 2 (metric + tabs + cards).

### 4.1 Top Section â€” Plan Strip

- **Layout:** Horizontal row of plan cards (or two rows on small screens).
- **Cards:** Free (current or not), Plus ($33.33/mo), Pro ($111.11/mo). Optional: â€œUltra Pro â€” Coming soonâ€ card.
- **Per card:**
  - Plan name and price.
  - One-line â€œwho itâ€™s forâ€ (e.g. Growth Â· Students Â· Studios).
  - Key limits (e.g. 1 project Â· 10 states Â· 200MB).
  - **Current plan:** â€œCurrent planâ€ label + â€œManage planâ€ button.
  - **Other plans:** â€œUpgrade to Plusâ€ / â€œUpgrade to Proâ€ button.
- **Requirement:** User must see their current plan and upgrade path at a glance.

### 4.2 Middle Section â€” Activity

- **Primary metric**
  - Label: e.g. â€œStates createdâ€ or â€œAll-time statesâ€.
  - Large number (e.g. 31,472 style from reference).
- **Activity heatmap**
  - Calendar-style grid (days Ã— weeks/months).
  - One cell per day. Color intensity = number of states created that day (green scale, with legend â€œFewerâ€ â†’ â€œMoreâ€).
- **Stats row (below heatmap)**
  - Most active month
  - Most active day
  - Longest streak (days)
  - Current streak (days)
- **Requirement:** Data comes from state creation events only (no â€œline editsâ€ â€” we donâ€™t have that). Backend must support: states per day (for heatmap), and derived stats (most active month/day, streaks).

### 4.3 Bottom Section â€” Projects

- **Header**
  - Title: e.g. â€œYour worldsâ€ or â€œProjectsâ€.
  - Primary action: **â€œInitialize projectâ€** button.
- **Content**
  - List or grid of project cards (Image 2 style).
  - **Per card:**
    - Project title.
    - Last activity (e.g. â€œUpdated 2 hours agoâ€ or last state timestamp).
    - State count (e.g. â€œ12 statesâ€).
    - Optional: storage used (small bar or text).
    - Optional: thumbnail/placeholder (MVP can be icon or gradient).
  - Clicking card opens **Project overview (timeline)**.
- **Empty state**
  - If no projects: short message + â€œInitialize projectâ€ CTA.

**Requirement:** Dashboard is the default landing after login. It must show plan, activity, and project list without requiring another click.

---

## 5. Projects List Page

- **Header**
  - Title: â€œProjectsâ€.
  - Usage hint: e.g. â€œ2 / 5 projectsâ€ (Plus) or â€œ1 / 1 projectâ€ (Free).
  - **â€œInitialize projectâ€** primary button.
- **List/table**
  - Rows: project name, visibility (Private/Unlisted/Public), state count, storage, last activity.
  - Row click â†’ project overview.
- **Limit reached**
  - Disable â€œInitialize projectâ€ and show inline message: â€œYouâ€™ve reached your project limit. Upgrade to add more.â€

**Requirement:** Same project cards/list data as dashboard bottom section; can be same component with different layout (table vs grid).

---

## 6. Project Overview (Timeline)

**Reference:** Image 1 structure (main panel + optional left filters). This is the core â€œdesign time machineâ€ view.

### 6.1 Header Bar

- **Left**
  - Project name (editable later; for MVP display only).
  - Badges: visibility (Private/Unlisted/Public), plan if needed, storage used.
- **Right**
  - **â€œCreate commitâ€** primary button (opens Create commit modal).
  - **â€œShare projectâ€** secondary (or link to project settings); respect plan (e.g. private share on Plus/Pro).

### 6.2 Left Panel â€” Timeline Filters (Optional for MVP)

- **Label:** â€œFilter timelineâ€.
- **Filters:**
  - File type (Rhino, InDesign, Illustrator, Other, All).
  - State type (All, Commits only, Drafts only) â€” useful when we have drafts.
  - Optional: date range later.
- **Requirement:** Filters affect the list of states in the main panel. Backend: `GET /projects/:id/states` supports query params for file_type, state_type.

### 6.3 Main Panel â€” Evolution Timeline

- **Layout:** Vertical list, newest at top (or left-to-right on wide screens; MVP can be vertical only).
- **Per state row (commit for Phase 1):**
  - State/commit message (title).
  - Timestamp (e.g. â€œToday, 14:32â€ or â€œMar 4, 2026â€).
  - File type badge (e.g. .3dm, .ai).
  - Optional: short note preview (first line).
  - **Actions (on hover or always visible):** Details, Download, Restore, Share (if allowed).
- **Current state**
  - Visual marker (e.g. â€œCurrentâ€ pill or accent border) on the state that is `current = true`.
- **Draft stacks (Phase 2)**
  - Between commits, show â€œ12 draftsâ€ collapsed; expand on click to show draft list.
- **Requirement:** Backend returns ordered states with `current` flag and optional `draft_count_after` for grouping.

### 6.4 Empty State

- No states yet: â€œNo states yet. Create your first commit to start the timeline.â€ + **â€œCreate commitâ€** button.

---

## 7. Create Commit Modal

**Reference:** Image 3 â€” single focused input/action bar. Modal is the main â€œcommitâ€ moment.

### 7.1 Layout

- Centered modal over the app. Dark overlay. Modal panel: dark surface, rounded corners.
- **Title:** â€œCreate commitâ€ or â€œSave stateâ€.

### 7.2 Steps (Single Flow for MVP)

1. **File**
   - Drop zone: â€œDrop your file here or click to upload.â€
   - Restrict to whitelist: .3dm, .ai, .psd, .indd, .pdf, .png, .jpg.
   - After select: show file name, size, detected file type badge. If over plan limit, show error and block.
2. **Commit message**
   - Required text field: â€œCommit messageâ€ (e.g. â€œFinal massing for pin-upâ€).
   - Placeholder: â€œWhat changed in this version?â€
3. **Optional fields (collapsible or secondary)**
   - Notes (multiline).
   - Scope: component, zone, page/artboard (optional for MVP).
4. **Actions**
   - **â€œCreate commitâ€** primary button.
   - Cancel (close modal).

### 7.3 During Upload

- After user clicks â€œCreate commitâ€:
  - Show **progress bar** and text â€œUploadingâ€¦ Donâ€™t close this window.â€
  - On success: â€œCommit createdâ€ and close modal; refresh timeline.
  - On error: show error message, keep modal open, allow retry.

**Requirement:** No commit is created without a file and a commit message. UI must not allow submit until both are present. Backend enforces the same.

---

## 8. State Detail Drawer (or Panel)

- **Trigger:** User clicks â€œDetailsâ€ (or the state row) on the timeline.
- **Layout:** Drawer from the right (or bottom on mobile). Overlay or push content.
- **Content:**
  - **Header:** State/commit message, timestamp.
  - **Meta:** File type badge, â€œCurrentâ€ if applicable.
  - **Notes:** Full notes text if any.
  - **File:** File name, size, **Download** button (signed URL).
  - **Comments (MVP simple):** List of comments (author, time, body). Input â€œAdd commentâ€ + submit.
  - **Actions:** Restore (primary), Share (if allowed), Copy link.
- **Requirement:** Download and Restore must work from this drawer. Backend: `GET /states/:id` returns state + file metadata + download URL.

---

## 9. Billing & Plan Page

- **Location:** Under Billing & Plan in sidebar.
- **Content:**
  - Current plan and renewal date (if paid).
  - **Usage:** Projects (e.g. 2/5), States (informational), Storage (e.g. 18 GB / limit).
  - Same **plan cards** as dashboard (Free, Plus, Pro, Coming soon).
  - Upgrade / Manage plan buttons â†’ Stripe Checkout or customer portal.
  - Optional: **Boosts** â€” â€œAdd +1 GB or +1 project for $11.11/moâ€ with quantity selector (Phase 1 can be simple or hide).
- **Requirement:** User can upgrade without leaving the app (redirect to Stripe and back). No payment forms in our UI; Stripe hosts checkout.

---

## 10. Landing Page (Marketing)

**Reference:** Image 3 â€” hero with circle and central bar.

### 10.1 Hero

- **Background:** Dark, subtle central glow (circle).
- **Headline:** â€œEvery world deserves memory.â€ or â€œBuilt to make you extraordinarily productive.â€
- **Subline:** â€œEsi is the best way to track, manage, and revisit every version of your creative work.â€
- **CTA bar (central):**
  - Feels like Image 3: one bar with primary action.
  - **â€œOpen Esiâ€** or **â€œGet startedâ€** primary button.
  - Optional: secondary â€œSee how it worksâ€ link (scroll or video).
- **Top right:** Sign in (ghost), Get started (primary).

### 10.2 Below the Fold (Summary)

- Video section: â€œSee how your work evolvesâ€ + embedded demo (upload, save version, compare, timeline, share).
- Sections: Pairs with tools (Rhino, Adobe, etc.), Turn ideas into evolving work, Your process organized, etc. (per landing structure doc).
- Final CTA: â€œStart building with Esiâ€ + **Begin** button.
- **Footer:** Product (Version Timeline, Collaboration, Pricing), Resources (Docs, Changelog), Company (About Aba), Legal (Privacy, Terms).

**Requirement:** Landing is unauthenticated. Primary CTA leads to sign-up or sign-in. No app shell on landing.

---

## 11. Auth Screens

- **Sign in / Sign up**
  - Dark full-screen. Centered card.
  - Logo / wordmark: â€œEsiâ€ or â€œAba Â· Esiâ€.
  - â€œContinue with Googleâ€ primary.
  - â€œOr continue with emailâ€ â€” email input + â€œSend magic linkâ€ (or password in future).
  - Small print: Terms, Privacy.
- **After sign-in:** Redirect to Dashboard (Overview).

---

## 12. Public Portfolio & Public Project (Read-Only)

**Reference:** Image 2 â€” grid of cards with cover, title, date, author.

### 12.1 Public Profile (User)

- **URL:** e.g. `/u/:username` or `/p/:token`.
- **Layout:** No app shell. Dark theme.
- **Content:** User name, optional avatar, â€œActive this weekâ€ bubble, simple activity strip, **grid of public projects** (cards: cover/placeholder, title, date, owner).
- Click project â†’ public project page.

### 12.2 Public Project Page

- **Header:** Project name, description, owner.
- **Timeline:** Read-only list of states (commits only by default; â€œShow draftsâ€ toggle if allowed).
- **Download:** Only if owner enabled downloads for share link.

**Requirement:** No edit actions. Backend must support unauthenticated read for public/unlisted links (e.g. by token or username + project slug).

---

## 13. UI â†’ Backend Checklist (So We Donâ€™t Get Ahead)

Before building backend in detail, UI needs these supported:

| UI Need | Backend / Data |
|--------|----------------|
| Plan strip + upgrade | Plan in user/subscription; Stripe products for Plus, Pro. |
| Activity heatmap + stats | States per day; derived â€œmost active month/dayâ€, â€œlongest streakâ€, â€œcurrent streakâ€. |
| Project list with counts | Projects + last_state_at, state_count, storage_bytes. |
| Timeline list | States for project, ordered, with `current`, optional `draft_count_after`. |
| Create commit | start â†’ upload â†’ finish; commit_message required. |
| State detail + Download | State + file metadata + signed download URL. |
| Restore | Set state as current (no new row for MVP). |
| Share links (later) | Token-based read for state or project. |
| Comments | state_comments table; list and create. |

This doc should be updated when we add or change screens (e.g. branching UI, sync client status). Keep `esi-mvp-technical-spec.md` in sync with any new API or data needed by these UI requirements.

---

## 14. Additional UI Considerations for v1 (Gaps to Address)

These are things the current spec doesnâ€™t fully spell out. Deciding them now keeps v1 consistent and avoids rework.

### 14.1 Loading States

- **Dashboard:** Skeleton placeholders for plan cards, activity heatmap, and project list until data loads. Avoid blank flash.
- **Projects list:** Skeleton rows or cards.
- **Timeline:** Skeleton rows for states while `GET /projects/:id/states` runs.
- **Create commit modal:** After â€œCreate commitâ€ click, show progress bar + â€œUploadingâ€¦â€ (already in spec). No spinner-only; user must see progress for large files.
- **State detail drawer:** Small spinner or skeleton while state + file metadata load.

**Requirement:** No screen should appear â€œfrozenâ€ without a clear loading indicator. Prefer skeletons over spinners for list/content.

### 14.2 Error States and Messaging

- **Upload failure (network or server):** In modal: clear message (â€œUpload failed. Check your connection and try again.â€) + **Retry** button. Keep file and message in form so user doesnâ€™t re-enter.
- **API errors (4xx/5xx):** Global or inline message. Avoid raw â€œ500 Internal Server Error.â€ Use: â€œSomething went wrong. Try again in a moment.â€ + optional â€œRetry.â€
- **Session expired / 401:** Show a single banner or small modal: â€œYour session expired. Please sign in again.â€ + Sign in button. Redirect to login after auth.
- **File type not allowed:** On drop or select: â€œThis file type isnâ€™t supported. Use .3dm, .ai, .psd, .indd, .pdf, .png, or .jpg.â€
- **File over plan limit:** In modal: â€œThis file is 250 MB. Your plan allows 200 MB per file. Upgrade to Plus for 1 GB.â€ + link to Billing.

**Requirement:** Every failure path has a user-facing message and a clear next action (retry, upgrade, sign in).

### 14.3 Empty States (Beyond Whatâ€™s Specified)

- **Activity heatmap with zero states:** Donâ€™t show a big â€œ0â€ only. Use: â€œNo activity yetâ€ or â€œCreate your first commit to see your timeline hereâ€ with a link to a project or â€œInitialize project.â€
- **Filter returns no results:** Timeline filters (file type, state type) with no matches: â€œNo states match these filters.â€ + â€œClear filtersâ€ or show all.
- **New user, no projects:** Already in spec; ensure itâ€™s the first thing they see on Dashboard.

### 14.4 Responsive and Mobile

- **Breakpoints:** Define at least: desktop (sidebar always visible), tablet (sidebar collapsible or overlay), mobile (hamburger menu for nav, single column, drawer from bottom for state detail).
- **Touch:** Buttons and action areas at least 44px for tap. Timeline row actions: either always visible on mobile or single â€œâ€¦â€ menu that opens actions.
- **Create commit modal:** On small screens, full-screen or near full-screen; scrollable form. Progress bar remains visible during upload.

**Requirement:** v1 doesnâ€™t need a perfect mobile app, but the app must be usable on tablet and phone (read timeline, create commit, download, restore). Document target min width (e.g. 320px) and test key flows.

### 14.5 Accessibility (Baseline)

- **Focus order:** Modal and drawer trap focus; close with Escape. Tab order follows visual order (sidebar â†’ main â†’ content).
- **Labels:** All form inputs have visible or aria labels. Buttons have clear labels (no icon-only unless aria-label).
- **Contrast:** Text and interactive elements meet WCAG AA (we already specified high contrast; validate with a checker).
- **Keyboard:** Enter submits Create commit form when valid. Escape closes modal and drawer.

**Requirement:** Donâ€™t ship v1 with focus traps or unlabeled controls. Full audit can follow later.

### 14.6 Confirmations and Destructive Actions

- **Restore state:** Before changing â€œcurrent,â€ confirm: â€œSet this state as current? Your timeline will reflect this as the active version.â€ **Confirm** / **Cancel**. Prevents misclicks.
- **Delete (if in v1):** If we allow â€œDelete projectâ€ or â€œDelete state,â€ always require confirmation and, for delete, a second step (e.g. type project name). If we donâ€™t allow delete in v1, hide the action and note in spec: â€œNo project or state deletion in v1.â€

**Requirement:** Any action that changes â€œcurrentâ€ or removes data must have an explicit confirmation step.

### 14.7 Toasts and Global Notifications

- **Success:** After commit created: short toast â€œCommit createdâ€ (auto-dismiss 3â€“5 s). Same for â€œState restored,â€ â€œLink copied.â€
- **Error:** API or upload failure can show toast + leave modal open, or only inline in modal. Prefer one place so user isnâ€™t overwhelmed.
- **Limit / paywall:** When user hits project or state limit, a dismissible banner or modal: â€œYouâ€™ve reached the Free plan limit (1 project, 10 states). Upgrade to add more.â€ + **Upgrade** button.

**Requirement:** Decide where toasts live (e.g. top-right or bottom) and stick to one pattern. Donâ€™t stack more than one or two toasts.

### 14.8 Navigation and Back Behavior

- **From Project timeline â†’ back to list:** User can click â€œProjectsâ€ in sidebar. Optional: breadcrumb â€œProjects > Thesis Worldâ€ in top bar or back arrow â€œâ† Projectsâ€ so they donâ€™t rely only on sidebar.
- **Deep link:** If user opens `/projects/123` directly, breadcrumb or back still makes sense (e.g. â€œProjectsâ€ link in top bar).

**Requirement:** At least one obvious way to go from a project page back to the project list (sidebar is minimum; breadcrumb improves clarity).

### 14.9 First-Time and Onboarding

- **Right after sign-up:** Redirect to Dashboard. If project count is 0, the existing empty state (â€œInitialize projectâ€) is the first CTA. Optional: one-time tooltip or short line â€œCreate your first project to start tracking versions.â€
- **No â€œtourâ€ or multi-step wizard required for v1** if the Dashboard empty state and single â€œInitialize projectâ€ are clear.

**Requirement:** New user lands on Dashboard and immediately sees what to do next (create project â†’ open project â†’ create commit). No dead end.

### 14.10 Limits and Paywall Placement

- **Project limit:** Already specified: disable â€œInitialize projectâ€ and show message when at limit.
- **State limit (e.g. Free = 10 states):** Check before opening Create commit modal (or at submit). If at limit: donâ€™t open modal; show inline message on project page or a small modal: â€œYouâ€™ve used all 10 states on the Free plan. Upgrade to Plus for unlimited states.â€ + **Upgrade**.
- **Storage limit:** If account or project is over storage limit, block new commit and show: â€œStorage limit reached. Upgrade or free up space.â€ (Free â€œfree up spaceâ€ could mean delete old states if we allow that later.)

**Requirement:** User never gets through the whole Create commit flow only to be rejected at the end. Check limits at entry (e.g. when clicking â€œCreate commitâ€) and again server-side.

### 14.11 Download Link Expiry

- Signed download URLs from the backend expire (e.g. 1 hour). Options:
  - **A:** â€œDownloadâ€ in state detail always calls API to get a fresh signed URL, then opens it. No expiry shown.
  - **B:** Show â€œLink expires in 1 hourâ€ and regenerate on click if expired.

**Requirement:** v1 can use A (always fresh URL on click). Document so backend returns a new URL on each `GET /states/:id` or via a dedicated â€œget download URLâ€ endpoint.

### 14.12 Stale Data and Refresh

- User has Project timeline open in two tabs. In one tab they create a commit. Other tab still shows old list.
- **Options:** Manual â€œRefreshâ€ button on timeline; or poll every N seconds; or refetch on window focus. For v1, **manual refresh** or **refetch on focus** is enough. No need for real-time push.

**Requirement:** User can see fresh data without closing the tab (e.g. refresh button or refetch when they come back to the tab). Show it in UI (e.g. â€œUpdated 2 min agoâ€ with refresh icon).

### 14.13 Project and State Management (v1 Scope)

- **Rename project:** Not in current spec. For v1, either â€œdisplay onlyâ€ or add â€œRenameâ€ in project header/settings. If we skip, document: â€œProject name not editable in v1.â€
- **Delete project / state:** If we allow delete: confirmations and clear copy (â€œDelete project and all its states? This canâ€™t be undone.â€). If we donâ€™t allow in v1, say so explicitly and hide delete actions.

**Requirement:** Decide for v1: (1) project rename: yes/no; (2) project delete: yes/no; (3) state delete: yes/no. Document and implement only whatâ€™s in scope.

### 14.14 Storage Warning (Per-Project)

- Product spec: warn when a single project passes 20 GB total.
- **Placement:** Project overview header (e.g. banner or small alert above timeline): â€œThis project is over 20 GB. Consider archiving old states or upgrading your plan.â€
- **Billing page:** Show per-project storage breakdown if we have it; otherwise total account storage vs limit.

**Requirement:** At least one visible warning when project storage > 20 GB. Backend must return project-level storage for this.

### 14.15 Help and Documentation

- Sidebar has â€œHelp / Contact / Docs.â€ Define:
  - **Docs:** Link to external docs (e.g. â€œHow to create a commit,â€ â€œWhat file types are supportedâ€) or a simple in-app help page.
  - **Contact:** Mailto or contact form link.
- Optional: first-time tooltips on Dashboard (â€œThis is your activity. Create commits to see it grow.â€). Not required for v1.

**Requirement:** Help and Contact are real links. Docs can be a single page or external site; document the URL.

---

## 15. v1 Scope Summary (UI Decisions to Lock In)

Before implementation, confirm:

| Topic | Decision for v1 |
|-------|------------------|
| Loading | Skeletons for dashboard, list, timeline; progress bar in modal. |
| Errors | Inline + toast where needed; 401 â†’ â€œSession expiredâ€ + sign in. |
| Empty activity | â€œNo activity yetâ€ + CTA to create first commit. |
| Mobile | Usable on 320px+; collapsible nav; touch-friendly targets. |
| A11y | Focus order, Escape, labels, WCAG AA contrast. |
| Restore | Confirmation before setting current state. |
| Toasts | One pattern (e.g. top-right), 3â€“5 s success. |
| Back nav | Sidebar + optional breadcrumb â€œProjects > Project name.â€ |
| New user | Dashboard empty state = main onboarding. |
| State limit | Check before opening Create commit; show upgrade message. |
| Download URL | Fresh URL on each Download click (no expiry in UI). |
| Stale data | Refresh button or refetch on window focus. |
| Rename project | In scope? Yes / No. |
| Delete project/state | In scope? Yes / No. |
| 20 GB warning | Banner on project overview when project > 20 GB. |
| Help | Docs + Contact links; target URL for Docs. |

Once these are decided, update this doc and the technical spec so backend and UI stay aligned.

