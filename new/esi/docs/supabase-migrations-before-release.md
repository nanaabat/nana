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

Both tiers run self-hosted Supabase on the AWS box (`i-09370716d37d97e1f`); there is no
public Postgres URL. Apply over SSM:

- **esi-test, automatic:** `esi-web-deploy-test.yml` has a migration gate. When a push to
  `staging` adds or edits `new/esi/supabase/migrations/*.sql`, the gate assumes the GitHub
  OIDC role (`AWS_ROLE_TO_ASSUME`) and runs `scripts/apply-aws-supabase-migrations.mjs`
  for exactly those files before the Vercel deploy. A failing statement fails the deploy.
  If `ESI_TEST_SUPABASE_DB_URL` is ever added, `supabase db push` is used instead.
- **esi-main, manual:** `node scripts/apply-aws-supabase-migrations.mjs --files <a.sql,b.sql> --also-main`
  with AWS creds, or the `esi-apply-aws-mnem-migration.yml` workflow (target `esi-main`)
  for the files it lists.
- Write migrations idempotent (`if not exists`, `drop ... if exists`). The SSM path runs
  files directly with `psql` and does not record versions in `supabase_migrations`.

## Note on reminders

Automated assistants cannot ping you on a schedule. Use this script in your release checklist, or add a CI step that fails/comments when `supabase/migrations` changes on a PR to `staging`/`main`.
