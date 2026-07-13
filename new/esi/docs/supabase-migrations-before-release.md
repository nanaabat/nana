# Supabase migrations before you ship

Vercel deploys **application code only**. It does **not** run `supabase/migrations` on your database. When a release adds or changes files under `new/esi/supabase/migrations/`, you must apply them to each Supabase project that will run that code (**test** for esi-test, **production** for esi-main), or the app will error on missing columns/tables.

## Am I about to ship a new migration?

From the **git repo root** (`nana`):

```bash
git fetch origin
npm run migrations:pending --prefix new/esi
```

Or with an explicit base (e.g. compare to `staging`):

```bash
node new/esi/scripts/check-pending-supabase-migrations.mjs origin/staging
```

- **No output / “No pending migration files”** → nothing to run on Supabase for migration drift vs that base.
- **Lists `.sql` files** → run those on the right Supabase project **before** or **as part of** the release, then verify the app (desktop sign-in, vault list, etc.).

## Chronicle-critical optional columns (`states`)

Studio Chronicle (`/studio`, `GET /api/studio/chronicle`) reads `states` with optional columns that may lag behind a Vercel deploy:

| Column | Migration(s) |
|--------|----------------|
| `ooo_version` | `20260330040000_add_states_ooo_version.sql`, `20260330120000_states_ooo_version_auto.sql` |
| `branch_name` | `20260331113000_add_states_branch_name.sql` |
| `source_relative_path` (on `state_files`) | `20260331122000_add_state_files_source_relative_path.sql` |

**Failure mode:** If prod Supabase is missing `states.ooo_version` (or related) and the app has no fallback, `GET /api/studio/chronicle` returns **500**. The Studio UI stays on “Loading your Chronicle…” and vault tabs can look empty.

**App fallbacks:** `lib/db/states.ts` retries selects/inserts without optional columns via `missingSchemaColumn` in `lib/db/schema-compat.ts`. Keep those fallbacks — code deploys still ship without SQL.

**Still apply migrations on prod.** Fallbacks avoid blank screens; they do not replace applying the SQL on production Supabase (`etboiirlkvsrlfgwwsaj`).

**Guardrails (local / promote):**

```bash
cd new/esi
npm run guardrails:chronicle          # static assert + unit test
npm run smoke:studio-chronicle        # live /api/studio/chronicle (401 OK; 500 fails)
```

Promote workflow (`esi-promote-to-production.yml`) runs both after aliasing tryesi.com.

## Applying migrations

- **Dashboard:** Supabase → **SQL Editor** → paste the contents of each listed file → run.
- **CLI:** `supabase link` to the project, then `supabase db push` (or your team’s equivalent).

## Note on reminders

Automated assistants cannot ping you on a schedule. Use this script in your release checklist, or add a CI step that fails/comments when `supabase/migrations` changes on a PR to `staging`/`main`.
