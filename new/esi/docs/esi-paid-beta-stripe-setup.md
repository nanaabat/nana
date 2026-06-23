# Paid beta — Stripe + Supabase setup

Run through this before the first paid tester. Full product spec: `ooo/docs/esi-paid-beta-launch.md`.

## 1. Supabase migration

```bash
cd new/esi
# Apply via Supabase CLI or dashboard SQL editor:
# supabase/migrations/20260617120000_paid_beta.sql
```

Creates: `invite_codes`, `user_subscriptions`, `analytics_events`.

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
ESI_ADMIN_EMAILS=you@example.com       # beta metrics API
```

Local dev without paywall: `ESI_BETA_REQUIRE_SUBSCRIPTION=0`

## 4. Seed invite codes (SQL)

```sql
insert into public.invite_codes (code, cohort_id, note)
values ('BETA-001', 'cohort-1', 'first paid tester');
```

## 5. Test flow

1. `npm run dev` in `new/esi`
2. Visit `/beta?code=BETA-001`
3. Sign in → Stripe Checkout (test card `4242...`)
4. Webhook fires → `user_subscriptions.status = active`
5. `GET /api/ooo/session` → `ready: true`, `subscription.active: true`
6. Without subscription → `ready: false`, `block_reason: subscription_missing`

## 6. Admin metrics

`GET /api/admin/beta-metrics` (admin email in `ESI_ADMIN_EMAILS`) returns MRR estimate, active subs, event counts.

## 7. Legal (before live charges)

- Publish Beta Agreement + Privacy updates on `/legal/*`
- Statement descriptor: **ESI BETA** (22 char max)
