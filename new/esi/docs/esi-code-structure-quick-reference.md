# Esi â€” Code Structure Quick Reference

One-page lookup. Full detail: `esi-code-structure-and-conventions.md`.

---

## Dependency direction (never reverse)

```
  app/ (pages, routes)
    â†“ uses
  components/
    â†“ use
  lib/ (auth, db, storage, billing)
    â†“ use
  types/ + config/ + lib/constants
```

**Rule:** `lib/` never imports from `app/` or `components/`.

---

## Folder tree

```
app/          â†’ Routes + page composition only. No Supabase/Stripe in pages.
  (auth)/     â†’ Login, callback
  (marketing)/â†’ Landing
  (app)/      â†’ Dashboard, projects, timeline (uses AppShell)
  (public)/   â†’ Read-only shared views
  api/        â†’ Thin handlers: parse â†’ call lib â†’ respond

components/   â†’ UI only. Data via props or hooks that call lib/ or API.
  ui/         â†’ Button, Input, Card, Badge
  layout/     â†’ AppShell, Sidebar, TopBar
  projects/   â†’ ProjectCard, Timeline, StateCard
  activity/   â†’ ActivityHeatmap, StatsRow
  plans/      â†’ PlanCard, PlanStrip
  shared/     â†’ Modals, Drawer, Toasts

lib/          â†’ Business logic + data. Single place for auth, DB, storage, billing.
  auth/       â†’ Session, get current user
  db/         â†’ Supabase client, project/state queries
  storage/    â†’ Upload/download paths, signed URLs
  billing/    â†’ Limits checks, Stripe
  constants/  â†’ plans.ts, files.ts
  utils/      â†’ format date/bytes, etc.

types/        â†’ Shared domain + API types (project, state, user, api.ts)
config/       â†’ env.ts only. All env through here.
```

---

## Where to put what

| What | Where |
|------|--------|
| Plan limits (projects, states, file size) | `lib/constants/plans.ts` |
| File whitelist / MIME types | `lib/constants/files.ts` |
| Env vars | `config/env.ts` |
| Get current user / session | `lib/auth/session.ts` |
| Supabase client (server + browser) | `lib/db/client.ts` |
| Project/state queries | `lib/db/project.ts`, `lib/db/state.ts` |
| Signed upload/download URLs | `lib/storage/upload.ts`, `lib/storage/download.ts` |
| â€œCan create project?â€ / over limit? | `lib/billing/limits.ts` |
| Stripe checkout + webhooks | `lib/billing/stripe.ts` |
| API request/response types | `types/api.ts` or `types/state.ts` etc. |
| Format date, bytes | `lib/utils/format.ts` |

---

## Naming

| Kind | Pattern | Example |
|------|---------|--------|
| Component file | `PascalCase.tsx` | `ProjectCard.tsx` |
| Page | `page.tsx` in route dir | `app/(app)/dashboard/page.tsx` |
| API route | `route.ts` in segment | `app/api/state/start/route.ts` |
| Lib module | `kebab-case.ts` or camelCase | `lib/db/state.ts` |
| Component | PascalCase | `ProjectCard` |
| Function | camelCase | `getCurrentUser` |
| Constant | UPPER_SNAKE or config object | `MAX_FILE_SIZE_BYTES`, `planLimits` |
| Type | PascalCase | `Project`, `ApiStateStartResponse` |
| Boolean | is/has/can | `isLoading`, `canCreateProject` |
| DB table/column | snake_case | `state_files`, `owner_id` |

---

## Swapping tech (what to touch)

| Change | Touch only | Rest unchanged |
|--------|------------|----------------|
| New DB (not Supabase) | `lib/db/*`, `config/env.ts` | app, components, API paths |
| New payments (not Stripe) | `lib/billing/*`, `config/env.ts` | plan constants, UI |
| New auth provider | `lib/auth/*`, login UI, callback | â€œget userâ€ contract, API auth checks |
| New UI framework | `app/`, `components/` | lib, types, config, API |
| **Desktop client (Electron)** | Separate repo | **Spec hub:** `docs/esi-desktop-index.md` — do not assume `/api/desktop/*` exists until re-implemented |
| **Crashes, feedback, usage (MVP)** | Web + desktop instrumentation, optional `app/api/*` | `docs/esi-mvp-feedback-usage-and-observability.md` |
| **Environments (test vs main, web + desktop)** | Hostnames, CI envs, Supabase projects | `docs/esi-environments-test-vs-main.md` |

---

## Before adding code

- [ ] New concern â†’ new file. Same concern â†’ existing file.
- [ ] New `lib/` module â†’ imports only from `types/`, `config/`, `lib/constants/`, other `lib/`. Never from `app/` or `components/`.
- [ ] Env â†’ `config/env.ts` only.
- [ ] Plan/file rules â†’ `lib/constants/`.
- [ ] API shapes â†’ `types/` and shared by route + client.
- [ ] Name so itâ€™s findable from this doc.

