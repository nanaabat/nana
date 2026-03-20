# Esi MVP â€” Activity + Sharing Design

**Purpose:** Define an MVPâ€‘level, reliable system for tracking â€œworkâ€ (activity), rendering a clean empty state, and using lightweight â€œshareâ€ mechanics that feel addictive for designersâ€”without complex animations or image generation.

**Source of truth alignment:**
- UI requirements: `docs/esi-mvp-ui-requirements.md` Â§4.2 Activity
- Technical spec: `docs/esi-mvp-technical-spec.md` (Phase 1 = web manual commits; states are the event source)
- Exposure policy: `docs/esi-mvp-private-public-exposure-for-memory-previews-and-files.md`

---

## 1) Definitions (MVP scope)

### 1.1 What counts as â€œactivityâ€

**MVP definition:** Activity = **state creation events**.

**Planning note:** The **project timeline / memory model** remains strictly state-based. If the dashboard chooses to count **project creation** as a light onboarding/account-level signal, that should stay an account-summary concern, not a redefinition of timeline memory.

- Event = a row in `states` (Phase 1 primarily `state_type="commit"`)
- Timestamp = `states.created_at`
- Optional filter: project_id, user_id

**Nonâ€‘goals (MVP):**
- No â€œtime spentâ€ tracking
- No â€œkeystrokes / edits / file diffsâ€
- No background â€œdraftâ€ activity unless/until Phase 2 exists

Why: states are the only authoritative signal we already own, and it matches the UI spec (â€œData comes from state creation events onlyâ€).

---

## 2) Activity Computation Contract (API shape)

This is the contract between backend and UI. The backend may compute it directly, or the UI may compute it from raw eventsâ€”but MVP should treat this as a single stable output.

### 2.1 Inputs (request)

**Required:**
- `user_id` (implicitly from auth session; not passed by client)

**Optional query params:**
- `project_id?: uuid` (show perâ€‘project activity on project page)
- `start_date?: YYYY-MM-DD` (defaults: today - 364 days)
- `end_date?: YYYY-MM-DD` (defaults: today)
- `state_type?: "commit" | "draft" | "all"` (defaults: `"commit"` in Phase 1)

### 2.2 Outputs (response)

```ts
export type ActivityDay = {
  date: string;        // "YYYY-MM-DD" in UTC
  count: number;       // number of states created that day
};

export type ActivityStats = {
  totalStates: number;           // sum(days.count)
  activeDays: number;            // number of days with count > 0

  mostActiveDay: {
    date: string | null;         // null if no activity
    count: number;               // 0 if no activity
  };

  mostActiveMonth: {
    month: string | null;        // "YYYY-MM" in UTC, null if no activity
    count: number;               // 0 if no activity
  };

  currentStreakDays: number;     // consecutive days ending today with count > 0
  longestStreakDays: number;     // max consecutive days with count > 0
};

export type ActivitySummaryResponse = {
  range: {
    start_date: string;           // "YYYY-MM-DD" UTC
    end_date: string;             // "YYYY-MM-DD" UTC
  };
  days: ActivityDay[];            // length = number of days in range, inclusive
  stats: ActivityStats;
};
```

### 2.4 Beta hardening: donâ€™t leak the scoring algorithm

In beta, assume some users will try to reverse-engineer â€œwhat countsâ€ by creating states and watching the UI change. We canâ€™t *fully* prevent inference if we display raw numbers, but we can **avoid making it easy**.

**MVP recommendation (beta): do not ship raw per-day counts to the client UI.**

Instead, ship *display levels* (buckets) only:

```ts
export type ActivityLevel = 0 | 1 | 2 | 3; // fewer â†’ more

export type ActivityDayLevel = {
  date: string;          // "YYYY-MM-DD" UTC
  level: ActivityLevel;  // computed server-side
};

export type ActivitySummaryResponseBeta = {
  range: { start_date: string; end_date: string };
  days: ActivityDayLevel[];  // no raw counts
  stats: {
    totalStates: number;     // optional; can be omitted or rounded in beta
    activeDays: number;
    mostActiveDay: { date: string | null; level: ActivityLevel };
    mostActiveMonth: { month: string | null; level: ActivityLevel };
    currentStreakDays: number;
    longestStreakDays: number;
  };
};
```

**UI rules to reduce algorithm visibility:**
- Heatmap uses **color only** (0â€“3). No per-cell tooltips showing counts during beta.
- Legend stays â€œFewer â†’ Moreâ€ without numeric thresholds.
- If we show totals at all, we can show **rounded totals** (â€œ~10 statesâ€) or hide totals in early beta.

**Why this works:** users can still see progress, but canâ€™t trivially map â€œ1 commit = X intensityâ€ or deduce thresholds from visible counts.

### 2.3 Computation rules

- **Timezone:** Use **UTC** for bucketing.
  - We can add user timezone later, but MVP must be deterministic.
- **days array:** Always return the full contiguous range with `count=0` for missing days.
- **mostActiveDay:** pick the max `count`; tie-breaker = earliest date (stable).
- **mostActiveMonth:** bucket by `YYYY-MM`; max sum; tie-breaker = earliest month (stable).
- **streak definition:** a â€œstreak dayâ€ = a day where `count > 0`.
  - `currentStreakDays`: count backwards from `end_date` until first zero.
  - `longestStreakDays`: max length of any consecutive run.

---

## 3) Empty-state rules (new user / no projects)

### 3.1 Global â€œno projects yetâ€

If user has **0 projects**:
- Dashboard **Projects section** shows the empty state with **Initialize project** CTA (already in UI spec).
- Dashboard **Activity** shows:
  - `totalStates = 0`
  - Heatmap all neutral cells
  - `mostActiveDay.date = null`, `mostActiveMonth.month = null`
  - `currentStreakDays = 0`, `longestStreakDays = 0`

### 3.2 Copy and presentation

Avoid showing â€œMarch 2026â€ or â€œWednesdayâ€ when thereâ€™s no activity.

Recommended rendering:
- **Most active month:** show `â€”` when null
- **Most active day:** show `â€”` when null
- **Streaks:** show `0 days` (explicit, not `â€”`)

### 3.4 Beta anti-gaming rules (minimal)

Even in beta, some users will â€œspam commitsâ€ to inflate streaks/badges. Keep rules simple and defensible:

- **Streak credit is binary per day**: a day is â€œactiveâ€ if `count > 0`. Extra commits that day donâ€™t increase streak.
- **Heatmap intensity is capped**: levels saturate quickly (0â€“3). Additional commits mostly wonâ€™t change the color.

We do **not** add penalties or throttles that punish legitimate use in MVP.

### 3.3 Firstâ€‘run guidance (lightweight)

When 0 projects:
- Under the Activity area, show one line:
  - â€œInitialize your first project to start your timeline.â€

No modal tours in MVP.

---

## 4) â€œShare Cardâ€ experiment (addictive, removable)

Goal: convert private work into public proof **without requiring a social network**.

### 4.1 What the share card is (MVP)

**A shareable, read-only page** (not an image generator), that looks like a â€œcardâ€.

Proposed route:
- `/share/activity/:token`

Content:
- Title: â€œEsi Activityâ€
- Subtitle: â€œLast 7 daysâ€ (or â€œLast 30 daysâ€)
- Small heatmap strip (7 or 30 cells) + two numbers:
  - â€œActive daysâ€
  - â€œCurrent streakâ€
- Footer watermark: â€œMade with Esiâ€ (small)

**Why page-not-image:** images/animation add complexity. A clean card page is still shareable (link), and we can add â€œexport PNGâ€ later.

### 4.2 Privacy rules (critical)

Default share card reveals **no project names**, no file names, no timestamps beyond dates.

Data shown:
- aggregated counts only
- only for the owner

### 4.2.1 Beta privacy + abuse protection

- **Opt-in only**: no sharing unless the user clicks â€œShare activityâ€.
- **Revocable**: user can revoke the token; revoked links return 404.
- **No indexing**: add `robots` noindex headers on share pages.
- **Rate limit**: rate-limit share creation and share page requests to reduce scraping.
- **No PII**: do not include email/name unless the user explicitly enables it later.

### 4.3 Token model (simple)

Create a table (Phase 1.5 if needed):
- `share_tokens`
  - `id` uuid
  - `owner_id` uuid
  - `token` text (random)
  - `scope` text: `"activity_week" | "activity_month"`
  - `created_at` timestamptz
  - `revoked_at` timestamptz nullable

**Share link behavior:**
- Owner can create/revoke tokens.
- Anyone with token can view (no auth).

### 4.4 MVP UI placement

On Dashboard Activity section:
- Button: **â€œShare activityâ€** (secondary)
- Clicking creates token + opens the share URL in a new tab.

If you want to keep MVP leaner:
- Hide button behind a feature flag `FEATURE_SHARE_ACTIVITY_CARD`.

### 4.5 Success metrics (beta)

- % of users who click â€œShare activityâ€
- # of share links created
- # of share page views (server logs)
- qualitative: do designers paste it into portfolio/IG/LinkedIn?

---

## 5) Milestones (portfolio-minded, simple)

Goal: give designers *earned* markers that feel like progress and are easy to show.

### 5.1 MVP milestone list

Milestones are derived from existing data (no extra tracking required):

1. **First world initialized** â€” when user creates first project
2. **First commit** â€” when user creates first `state_type="commit"`
3. **3 commits** â€” total commits >= 3
4. **10 commits** â€” total commits >= 10
5. **7â€‘day streak** â€” `longestStreakDays >= 7`

### 5.2 How to display (MVP)

On Dashboard:
- Add a small â€œMilestonesâ€ row under Activity stats:
  - show up to 3 tiles:
    - Achieved: normal
    - Not achieved: muted/locked

Optional: show one line when a milestone is achieved:
- â€œMilestone reached: First commitâ€

No confetti/animations in MVP.

### 5.3 Share tie-in

On the share activity card page:
- Show **one** earned milestone line (optional):
  - â€œMilestone: 7â€‘day streakâ€ (only if achieved)

This stays â€œportfolioâ€ rather than â€œgameâ€.

---

## 5.4 Encouragement (fun, minimal, non-intrusive)

Goal: make the early experience feel rewarding without turning Esi into a game.

### Principles
- **Earned, not random**: triggered by real events (first commit, streak, etc.).
- **Rare**: show at most **one encouragement per day**.
- **Non-sticky**: appears once (toast/banner) then returns to normal UI.
- **No algorithm leakage**: do not expose thresholds in UI copy.

### MVP encouragement triggers

All triggers are derived from the existing ActivitySummary stats (no new tracking):

- **First commit created**: when `totalStates` transitions from 0 â†’ 1
  - Copy: â€œNice. Your timeline has started.â€
- **New best streak**: when `currentStreakDays` becomes `longestStreakDays` and is > previous best
  - Copy: â€œNew personal best.â€
- **Consistency**: when `activeDays` in last 7 days reaches 3+
  - Copy: â€œGood momentum.â€

### Presentation (MVP)

- Show as a small banner above the activity section, or a toast.
- Dismissable, and never blocks actions.

### Storage (MVP)

To prevent repeat spam, store â€œlast encouragement shownâ€ per user:
- Option A (simplest): `user_settings.last_encouragement_at` + `last_encouragement_key`
- Option B (stateless): only show encouragement on the client for the current session (acceptable for early beta).

Recommendation for MVP beta: **Option B** (stateless) until we have a proper `user_settings` table.

---

## 6) Backend notes (minimal)

To support this doc, backend needs:
- Query: states per day in range (group by UTC day)
- Derived stats computed server-side OR computed in a shared lib function
- Optional: share token create/revoke + public read endpoint

Phase 1 can ship Activity UI using only authenticated endpoints. Share tokens can be a feature flag.

### 6.1 Beta operational considerations

- **Invite-only option**: keep the ability to restrict signups (allowlist / invite) to reduce abuse.
- **Audit logging**: log share token create/revoke, and share page views (aggregate only).
- **Caching**: do not cache authenticated user activity responses at CDN/proxy layers.
- **RLS**: enforce ownership server-side; never accept `user_id` from the client.

---

## 7) MVP acceptance checklist

- New user with 0 projects sees:
  - Activity total = 0
  - Heatmap empty/neutral
  - Most active month/day = â€œâ€”â€
  - Streaks = 0 days
  - Projects empty state + Initialize CTA
- Creating a first project does not create activity by itself (until first commit exists).
- Creating a commit increments that dayâ€™s count and updates stats deterministically.
- Share activity card (if enabled) reveals only aggregate counts; no private metadata leaks.


