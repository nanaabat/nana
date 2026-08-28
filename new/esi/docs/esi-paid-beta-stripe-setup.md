# Paid beta Stripe + Supabase setup

Run through this before the first paid tester. Full product spec: `ooo/docs/esi-paid-beta-launch.md`.

## 1. Supabase migration

```bash
cd new/esi
# Apply via Supabase CLI or dashboard SQL editor:
# supabase/migrations/20260617120000_paid_beta.sql
```

Creates: `invite_codes`, `user_subscriptions`, `analytics_events`.

Also apply `supabase/migrations/20260614130000_invite_complimentary.sql` for complimentary / test bypass codes.

## 2. Stripe Dashboard

1. Create product **Esi Beta Access**
2. Create price **$20/month** recurring → copy Price ID (`price_...`)
3. Enable **Customer Portal** (cancel + update card)
4. Create webhook endpoint: `https://<your-domain>/api/billing/webhooks/stripe`
   - Events: `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.updated`, `customer.subscription.deleted`

## 3. Environment (`.env.local`)

```env
NEXT_PUBLIC_APP_URL=https://your-esi-domain.com
STRIPE_SECRET_KEY=sk_live_...          # sk_test_... for sandbox
STRIPE_PRICE_BETA_MONTHLY=price_...
STRIPE_WEBHOOK_SECRET=whsec_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_...
SUPABASE_SERVICE_ROLE_KEY=...          # required for webhooks + invite validate
ESI_BETA_REQUIRE_SUBSCRIPTION=1
ESI_BETA_COMPLIMENTARY_CODES=ESI-PILOT-TEST   # owner QA bypasses Stripe (optional)
ESI_ADMIN_EMAILS=you@example.com       # staff: beta metrics + unlock beta/OOO without Stripe
```

Local dev without paywall: `ESI_BETA_REQUIRE_SUBSCRIPTION=0`

## 4. Seed invite codes (SQL)

```sql
insert into public.invite_codes (code, cohort_id, note)
values ('BETA-001', 'cohort-1', 'first paid tester');
```

## 5. Test flow

### Payment connection (Stripe test mode)

1. `npm run dev` in `new/esi`
2. Sign in, then click **Get Pro** on `/pricing` you'll land on `/checkout` to enter your invite code, then continue to Stripe (test card `4242 4242 4242 4242`)
3. Or visit `/checkout?invite=BETA-001` directly after sign-in
4. Webhook fires → `user_subscriptions.status = active`
5. Redirect to `/billing?checkout=success` → **Open Studio**
6. `GET /api/ooo/session` → `ready: true`, `subscription.active: true`
7. Without subscription → `ready: false`, `block_reason: subscription_missing`

Local webhooks: `stripe listen --forward-to localhost:3000/api/billing/webhooks/stripe`

### Owner bypass (no charge)

Use **`ESI-PILOT-TEST`** to activate beta without Stripe for testing subscription gating and Rhino connect before live billing:

1. Set `ESI_BETA_COMPLIMENTARY_CODES=ESI-PILOT-TEST` in `.env.local` (or seed via complimentary migration)
2. Visit `/checkout?invite=ESI-PILOT-TEST` → sign in → **Activate beta access (no charge)**
3. Studio and OOO connect unlock without a Stripe subscription

Paid testers need a valid invite code (e.g. `BETA-001`) on `/checkout`, then pay at **$20/mo + Stripe fees/taxes**.

## 6. Admin metrics

`GET /api/admin/beta-metrics` (admin email in `ESI_ADMIN_EMAILS`) returns MRR estimate, active subs, event counts.

## 6b. After a DB wipe (everyone shows Free)

Local AWS RDS `user_subscriptions` is gone; Stripe still has paid seats. Run Stripe reconcile (via web host → AWS DB) and re-seed staff / waived seats. Full procedure: [`billing-plan-restore.md`](./billing-plan-restore.md).

## 7. Legal (before live charges)

- Publish Beta Agreement + Privacy updates on `/legal/*`
- Statement descriptor: **ESI BETA** (22 char max)
