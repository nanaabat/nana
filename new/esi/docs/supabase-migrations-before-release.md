# Supabase migrations — before you ship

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

## Applying migrations

- **Dashboard:** Supabase → **SQL Editor** → paste the contents of each listed file → run.
- **CLI:** `supabase link` to the project, then `supabase db push` (or your team’s equivalent).

## Note on reminders

Automated assistants cannot ping you on a schedule. Use this script in your release checklist, or add a CI step that fails/comments when `supabase/migrations` changes on a PR to `staging`/`main`.
