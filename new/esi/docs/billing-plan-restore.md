# Billing plan restore (after AWS RDS wipe / free-for-all)

When **AWS RDS** `user_subscriptions` is emptied (or migrated without billing rows) while **Stripe still has active seats**, the app shows **Free** for everyone until local mirrors are repaired.

Identity and Postgres live on **AWS** (self-hosted GoTrue + PostgREST on EC2 `esi-supabase-test`, databases `esi` / `esi_main`). The app still uses `supabase-js` clients against that stack. Do **not** use Supabase Cloud SQL Editor for restore.

Stripe is source of truth for **paid** Pro Beta / Individual. Admin staff and waived (complimentary) seats are **not** in Stripe and must be restored separately.

## Why everyone looked Free

| Seat type | Source of truth | After wipe |
|-----------|-----------------|------------|
| Paid Pro Beta | Stripe subscription → AWS `user_subscriptions` | Local row gone; UI read only DB → Free |
| Staff / admin | `ESI_ADMIN_EMAILS` (Vercel) + `esi_team_admins` | Env still works; **DB team admins** lost |
| Waived / complimentary | `user_subscriptions` with no Stripe ids (+ invite flags) | **Gone**; Stripe reconcile cannot restore |

Plan label in the app shell comes from `getBetaMembershipForUser` → `resolvePlanForUser`. Those paths now self-heal paid seats from Stripe when the local row is missing (throttled). **Bulk reconcile** is still the fastest fix for the whole cohort.

## Data plane (AWS)

| Tier | Web host | Auth / API | Postgres (RDS) |
|------|----------|------------|----------------|
| esi-test | m7k9n2 / esi-test | AWS GoTrue on EC2 | `esi` via `GOTRUE_DATABASE_URL` |
| Prod | p4x2q8 / tryesi.com | `https://auth.tryesi.com` | `esi_main` via `GOTRUE_DATABASE_URL_MAIN` |

EC2: `i-09370716d37d97e1f` (us-east-2), compose `/opt/esi-supabase/`. Migrations / read-only checks: `scripts/apply-aws-*.mjs` pattern (SSM + `psql`), not cloud.supabase.com.

## 1. Paid seats: reconcile Stripe → AWS RDS

Reconcile runs **through the web host** (Vercel env Stripe keys + service role writing the host's AWS DB). Prefer Admin API; no direct SQL required for paid seats.

### Option A: Admin API (preferred)

Signed-in **admin** with `beta_invites` capability:

**esi-test (m7k9n2):** writes AWS DB `esi` with **test** Stripe.

```bash
curl -X POST "https://m7k9n2.tryesi.com/api/admin/billing/reconcile" \
  -H "Content-Type: application/json" \
  -H "Cookie: <admin-session-cookie>" \
  -d '{"all":true,"limit":500}'
```

**Prod preview (p4x2q8) / tryesi.com** (same prod DB `esi_main`; use the host you are signed into):

```bash
curl -X POST "https://p4x2q8.tryesi.com/api/admin/billing/reconcile" \
  -H "Content-Type: application/json" \
  -H "Cookie: <admin-session-cookie>" \
  -d '{"all":true,"limit":500}'
```

Single user:

```bash
curl -X POST "https://<host>/api/admin/billing/reconcile" \
  -H "Content-Type: application/json" \
  -H "Cookie: <admin-session-cookie>" \
  -d '{"email":"user@example.com"}'
```

### Option B: Script wrapper

```bash
cd new/esi
# Session cookie from a signed-in admin browser on that host
set ESI_ADMIN_RECONCILE_COOKIE=<cookie>
set NEXT_PUBLIC_APP_URL=https://m7k9n2.tryesi.com   # or p4x2q8 / tryesi.com
node scripts/reconcile-stripe-subscriptions.mjs --all --limit 500
```

### Optional: verify row counts on AWS RDS (read-only)

Via SSM on `esi-supabase-test` (same pattern as `scripts/apply-aws-*.mjs`):

```sql
select count(*) as total,
  count(*) filter (where status in ('active','trialing')) as activeish,
  count(*) filter (where stripe_subscription_id is not null and status in ('active','trialing')) as paid_active,
  count(*) filter (where stripe_subscription_id is null and status in ('active','trialing')) as waived_or_comp
from user_subscriptions;
```

Run against `GOTRUE_DATABASE_URL` (esi-test) and `GOTRUE_DATABASE_URL_MAIN` (prod).

### Checks

- Response `synced` count should match active + trialing Stripe seats that resolve to auth users.
- `unresolved` / `reason: user_unresolved` means Stripe customer email has no auth user yet (they must sign up with that email).
- Confirm host Stripe mode: **esi-test** uses test Stripe; **p4x2q8 / tryesi** use live Stripe. Do not reconcile test keys against prod DB.

Self-heal also runs on `GET /api/billing/status` and (throttled) on plan resolve when a row is missing. Self-heal must be **deployed** on that host to help individual users before bulk reconcile.

## 2. Staff / admin plan

Staff is **not** a Stripe product. `resolvePlanForUser` returns `staff` when the email is admin (`ESI_ADMIN_EMAILS` or `esi_team_admins`). That unlocks Admin OS and bypasses the beta paywall without a `user_subscriptions` row.

### Canonical OG emails (keep on esi-test + esi-main Vercel)

- `turkson.nanaabaa@gmail.com`
- `turks22n@mtholyoke.edu`
- `nturkson@gsd.harvard.edu`

Merge into existing `ESI_ADMIN_EMAILS`; do not wipe other admins already listed. Sync scripts (`scripts/sync-esi-test-vercel-env.mjs`, `scripts/sync-esi-main-vercel-env.mjs`) push the env **key** from CI/local secrets; they do not embed the address list in git.

1. Confirm **`ESI_ADMIN_EMAILS`** on Vercel projects **esi-test** and **esi-main**.
2. Re-add team admins wiped from DB: Admin → Access (`/admin/access`) as an OG admin.
3. Docs: `docs/PEOPLE_AND_BETA_OPS.md`, `lib/billing/admin.ts`, `lib/db/team-admins.ts`.

If an admin still shows Free, their email is missing from both env and `esi_team_admins`.

### Volunteer engineer (not Staff)

Waived Pro Beta tagged `product=volunteer_engineer`. Grant: `scripts/apply-aws-volunteer-engineer-grants.mjs --also-main`. Never Admin OS. See `secrets/volunteer-engineers/README.md`.

## 3. Waived / complimentary seats

Stored as `user_subscriptions` with `status=active`, **no** `stripe_subscription_id`, and usually `product=pro-beta` (or null → treated as Pro Beta caps). Also: complimentary `invite_codes`, Admin **grant one month free** on beta requests.

Stripe reconcile **cannot** restore these. Re-apply:

1. **Applications inbox** (`/admin/application`): `grant_one_month_free` on the accepted request (direct grant if auth user exists).
2. Or mint / reuse a **complimentary invite** and have them open `/checkout?invite=CODE` → Activate (no charge).
3. Env bypass codes: `ESI_BETA_COMPLIMENTARY_CODES` (see `docs/esi-paid-beta-stripe-setup.md`).
4. Temp engineer OOO: `scripts/grant-temp-engineer-ooo-once.mjs` / Legal grant path (separate from paid beta).

Keep a private ops list of waived emails outside the wiped DB (not committed to git).

## 4. Host matrix

| Host | AWS DB | Stripe | Reconcile against |
|------|--------|--------|-------------------|
| m7k9n2 / esi-test | RDS `esi` | test keys | test Stripe → test DB |
| p4x2q8 | RDS `esi_main` | live keys | live Stripe → prod DB |
| tryesi.com | same `esi_main` as p4x2q8 | live keys | live Stripe (same seats) |

Never point prod web at test Core or test Stripe. Never run restore against Supabase Cloud.

## Key files

- `lib/billing/reconcile-stripe-subscriptions.ts` - Stripe → DB mirror
- `lib/billing/resolve-plan.ts` - effective plan (+ self-heal)
- `lib/beta/membership.ts` - shell plan label
- `app/api/admin/billing/reconcile/route.ts` - admin bulk / single
- `app/api/billing/status/route.ts` - per-user heal
- `scripts/reconcile-stripe-subscriptions.mjs` - curl wrapper
- `lib/billing/grant-one-month-free.ts` / `lib/billing/activate-invite.ts` - waived seats
- `lib/auth/require-admin.ts` / `ESI_ADMIN_EMAILS` - staff
- `docs/aws-gotrue-auth.md` - AWS auth plane

Related: `docs/esi-paid-beta-stripe-setup.md`, `ooo/docs/esi-paid-beta-launch.md`.
