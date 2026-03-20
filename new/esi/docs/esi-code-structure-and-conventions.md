# Esi â€” Code Structure & Conventions

**Goal:** Code that humans and AI can read quickly, and that stays safe to change when we swap libraries, add features, or adopt new tech. One clear place for each kind of thing.

---

## 1. Principles

| Principle | Why |
|-----------|-----|
| **One place per concern** | Constants, types, API shape, env, and UI each have a home. No hunting. |
| **Dependencies point inward** | UI calls services; services call data; nothing in `lib/` imports from `app/` or `components/`. New tech replaces one layer without breaking others. |
| **Names explain intent** | Files and symbols are named so you know what they do without opening them. |
| **Explicit over clever** | Prefer obvious structure and a few extra files over â€œsmartâ€ abstractions. Future-you and AI both benefit. |
| **Docs at the boundary** | Document *what* and *why* at the top of modules and at API boundaries. Avoid commenting every line. |

---

## 2. Folder Structure (Next.js App Router)

```
esi/
â”œâ”€â”€ app/                    # Routes and route-level UI only
â”‚   â”œâ”€â”€ (auth)/             # Login, signup, callback â€” no app shell
â”‚   â”œâ”€â”€ (marketing)/       # Landing â€” no app shell
â”‚   â”œâ”€â”€ (app)/              # Dashboard, projects, timeline â€” uses AppShell
â”‚   â”‚   â”œâ”€â”€ layout.tsx      # App shell wrapper
â”‚   â”‚   â”œâ”€â”€ dashboard/
â”‚   â”‚   â”œâ”€â”€ projects/
â”‚   â”‚   â””â”€â”€ ...
â”‚   â”œâ”€â”€ (public)/           # Read-only shared views (e.g. /u/:username)
â”‚   â”œâ”€â”€ api/                # API route handlers only; thin, delegate to lib
â”‚   â”‚   â”œâ”€â”€ projects/
â”‚   â”‚   â”œâ”€â”€ state/
â”‚   â”‚   â””â”€â”€ ...
â”‚   â””â”€â”€ layout.tsx          # Root layout (fonts, providers)
â”‚
â”œâ”€â”€ components/             # Reusable UI building blocks
â”‚   â”œâ”€â”€ ui/                 # Primitives: Button, Input, Card, Badge (no business logic)
â”‚   â”œâ”€â”€ layout/             # AppShell, Sidebar, TopBar
â”‚   â”œâ”€â”€ projects/           # ProjectCard, ProjectList, Timeline, StateCard
â”‚   â”œâ”€â”€ activity/            # ActivityHeatmap, StatsRow
â”‚   â”œâ”€â”€ plans/               # PlanCard, PlanStrip
â”‚   â””â”€â”€ shared/              # Modals, Drawer, Toasts â€” shared across features
â”‚
â”œâ”€â”€ lib/                    # Business logic, data access, config â€” no UI
â”‚   â”œâ”€â”€ api/                # Shape of API (types, response helpers)
â”‚   â”œâ”€â”€ auth/               # Get current user, session â€” single place for auth
â”‚   â”œâ”€â”€ db/                 # Supabase client, queries, RLS helpers (or repositories)
â”‚   â”œâ”€â”€ storage/            # Upload/download paths, signed URLs â€” single place for storage
â”‚   â”œâ”€â”€ billing/            # Plan limits, Stripe helpers â€” single place for billing
â”‚   â”œâ”€â”€ constants/          # App-wide constants (plan limits, file whitelist, etc.)
â”‚   â””â”€â”€ utils/              # Pure helpers (format date, format bytes, etc.)
â”‚
â”œâ”€â”€ types/                  # Shared TypeScript types (domain + API)
â”‚   â”œâ”€â”€ project.ts
â”‚   â”œâ”€â”€ state.ts
â”‚   â”œâ”€â”€ user.ts
â”‚   â””â”€â”€ api.ts              # Request/response shapes for API routes
â”‚
â”œâ”€â”€ config/                 # Env and build-time config in one place
â”‚   â””â”€â”€ env.ts              # Validated env vars (NEXT_PUBLIC_*, SUPABASE_*, STRIPE_*)
â”‚
â”œâ”€â”€ docs/                   # Product and technical specs (this file and others)
â”‚
â””â”€â”€ public/                 # Static assets
```

**Rules:**

- **`app/`** â€” Only routing and composing components. No business logic; no direct Supabase/Stripe calls in page components. Pages fetch via `lib/` or server components call `lib/` functions.
- **`app/api/`** â€” Route handlers parse request, validate, then call `lib/` (e.g. `lib/db/state.ts`, `lib/storage/upload.ts`). Handlers stay thin (â‰ˆ20â€“40 lines).
- **`components/`** â€” Presentational or feature-specific. They receive data as props or get it via hooks that call `lib/` or fetch from our API. No raw Supabase in components.
- **`lib/`** â€” Single source of truth for: auth, DB access, storage, billing rules. When we change Supabase or Stripe, we touch `lib/` only.
- **`types/`** â€” Shared types. API request/response types live here so both frontend and API routes use the same shape.
- **`config/`** â€” All env read through `config/env.ts`. No `process.env` scattered in app or lib.

---

## 3. Naming Conventions

### 3.1 Files

| Kind | Pattern | Example |
|------|---------|--------|
| React component | `PascalCase.tsx` | `ProjectCard.tsx`, `CreateCommitModal.tsx` |
| Page (App Router) | `page.tsx` inside route folder | `app/(app)/dashboard/page.tsx` |
| Layout | `layout.tsx` | `app/(app)/layout.tsx` |
| API route | `route.ts` in segment folder | `app/api/state/start/route.ts` |
| Lib module | `kebab-case.ts` or `camelCase.ts` | `lib/db/state.ts`, `lib/auth/session.ts` |
| Types | `kebab-case.ts` or domain name | `types/state.ts`, `types/api.ts` |
| Config | descriptive | `config/env.ts` |
| Constants | descriptive | `lib/constants/plans.ts` |

### 3.2 Code

| Kind | Pattern | Example |
|------|---------|--------|
| Component | PascalCase | `ProjectCard`, `ActivityHeatmap` |
| Function | camelCase | `getCurrentUser`, `createState` |
| Constant | UPPER_SNAKE or camelCase for config objects | `MAX_FILE_SIZE_BYTES`, `planLimits` |
| Type/Interface | PascalCase | `Project`, `State`, `ApiStateStartResponse` |
| Boolean variables | prefix with is/has/can | `isLoading`, `hasNextPage`, `canCreateProject` |

### 3.3 API Routes

- **Path:** REST-style, plural for collections. `GET /api/projects`, `GET /api/projects/[id]/states`, `POST /api/state/start`.
- **Handlers:** Export `GET`, `POST`, etc. Name the file `route.ts` so the framework finds it.

### 3.4 Database

- **Tables:** `snake_case` (e.g. `state_files`, `project_members`). Matches Supabase/Postgres default.
- **Columns:** `snake_case`. Use same names in TypeScript types; map in one place if needed (e.g. in `lib/db/`).

---

## 4. Layers and Dependency Direction

```
  app/ (pages, routes)
    â†“ uses
  components/
    â†“ use
  lib/ (auth, db, storage, billing, api client)
    â†“ use
  types/ + config/ + constants
```

**Rules:**

- **`lib/`** must not import from `app/` or `components/`. It can import from `types/`, `config/`, `lib/constants/`, and other `lib/` modules.
- **`components/`** can import from `lib/` (e.g. hooks, helpers), `types/`, and other components. They should not import API route handlers or reach into `app/api/` internals.
- **`app/`** can import components and lib. Page components should not contain business logic; they call hooks or server functions that live in `lib/`.

**Why:** When we replace Supabase with something else, we change `lib/db/` and maybe `config/env.ts`. When we replace Stripe, we change `lib/billing/`. UI and routes stay intact.

---

## 5. Where to Put What

| What | Where | Notes |
|------|--------|--------|
| Plan limits (projects, states, file size per plan) | `lib/constants/plans.ts` | Single object; API and UI both read it. |
| Allowed file extensions / MIME types | `lib/constants/files.ts` | Whitelist; used in validation and UI. |
| Env vars (Supabase URL, Stripe key, etc.) | `config/env.ts` | Validate at startup; export typed object. |
| â€œGet current userâ€ / session | `lib/auth/session.ts` | Used by API routes and server components. |
| Supabase client (server vs browser) | `lib/db/client.ts` | Create server client and browser client once; reuse. |
| Queries (get project, list states, create state) | `lib/db/project.ts`, `lib/db/state.ts` | Functions that take params and return typed data. |
| Signed upload/download URLs | `lib/storage/upload.ts`, `lib/storage/download.ts` | All storage paths and bucket names here. |
| â€œCan user create project?â€ / â€œIs over limit?â€ | `lib/billing/limits.ts` | Pure functions using plan constants and usage data. |
| Stripe checkout / webhook payload handling | `lib/billing/stripe.ts` | API routes call these; no Stripe logic in route files. |
| API request/response types | `types/api.ts` or `types/state.ts` etc. | Shared by frontend fetch and API route handlers. |
| Format date, format bytes, etc. | `lib/utils/format.ts` | Pure functions; easy to test. |

---

## 6. Documentation in Code

- **Module top:** One short comment or JSDoc explaining *what this module is for* and *when to use it*. Example: `lib/db/state.ts` â€” â€œCreate and read states and state_files. Used by API routes and server components. Do not call from client components directly.â€
- **Public functions:** JSDoc with one line description and `@param` / `@returns` if not obvious. No need to describe every line inside.
- **Complex logic:** Comment the *why* (e.g. â€œDebounce 15s to avoid duplicate drafts on rapid saveâ€). Avoid commenting the *how* when the code is clear.
- **API routes:** At top of file, list the route and purpose. Example: `POST /api/state/start â€” Creates a draft or commit shell and returns signed upload URL. Called by web app and (later) sync client.`

This helps AI and humans quickly know where to look and what each file is responsible for.

---

## 7. Making Future Tech Changes Safe

| Change | What to touch | What stays the same |
|--------|----------------|---------------------|
| Swap Supabase for another DB | `lib/db/*`, `config/env.ts`, maybe `lib/auth/` if auth moves | `app/`, `components/`, API route *paths*, types (domain types stay; DB client types change) |
| Swap Stripe for another payment provider | `lib/billing/*`, `config/env.ts`, webhook route body parsing | Plan limits in `lib/constants/plans.ts` stay; only the â€œchargeâ€ and â€œsubscriptionâ€ implementation changes |
| New auth provider (e.g. Auth0) | `lib/auth/*`, login/signup UI, callback route | Rest of app still â€œget current userâ€ and â€œrequire authâ€; API routes keep same auth checks |
| New UI framework (e.g. different from React) | `app/`, `components/` | `lib/`, `types/`, `config/`, API contract can stay; only the consumer changes |
| New API version (e.g. v2 routes) | New `app/api/v2/` and maybe new `lib/api/` modules | Existing `lib/db/`, `lib/storage/` can be reused from v2 handlers |

**Rule:** Implement behind interfaces or small modules. Dependencies point inward. Replace one layer at a time and run tests.

---

## 8. AI-Friendly Habits

- **Predictable paths:** File names and folder structure match this doc. AI (and humans) can guess â€œauth lives in `lib/auth/`â€, â€œstate API in `app/api/state/`â€.
- **One job per file:** `lib/db/state.ts` does state CRUD; it doesnâ€™t also do billing. Easier to prompt â€œchange how we create a stateâ€ and point to one file.
- **Explicit exports:** Prefer named exports. Index files (e.g. `lib/db/index.ts`) can re-export so that `import { getState } from '@/lib/db'` works. Reduces â€œwhere is this fromâ€ confusion.
- **Types next to usage:** Keep API request/response types in `types/api.ts` (or colocated with the feature) and import them in both the API route and the client. Same shape everywhere.
- **Constants over magic numbers:** `MAX_FILE_SIZE_FREE` in `lib/constants/plans.ts` instead of `200 * 1024 * 1024` in the middle of a handler. AI and humans can search for the constant name.

---

## 9. Checklist Before Adding New Code

- [ ] Does it belong in an existing file or a new one? (New file if new concern or new public API.)
- [ ] If itâ€™s a new module in `lib/`, does it depend only on types, config, constants, or other lib? (No imports from `app/` or `components/`.)
- [ ] Are env vars read through `config/env.ts`?
- [ ] Are plan limits and file rules in `lib/constants/`?
- [ ] Are API request/response types in `types/` and shared?
- [ ] Is the new route or component named so that someone can find it from this doc?

---

## 10. Doc History

| Date | Change |
|------|--------|
| (initial) | Created. Aligns with Esi MVP (Next.js App Router, Supabase, Stripe). |

*When we add new layers (e.g. queue, cache, sync client), add a section and keep dependency direction clear.*

