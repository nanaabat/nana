#!/usr/bin/env node
/**
 * Lists esi-main env vars required for feature parity with esi-test.
 * Paste values from .env.main.local into Vercel → esi-main → Settings → Environment Variables
 * (targets: Production + Preview).
 */

const KEYS = [
  "NEXT_PUBLIC_APP_URL",
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "GOTRUE_JWT_SECRET",
  "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY",
  "STRIPE_SECRET_KEY",
  "STRIPE_PRICE_BETA_MONTHLY",
  "STRIPE_PRICE_GOS_MONTHLY",
  "STRIPE_WEBHOOK_SECRET",
  "ESI_BETA_REQUIRE_SUBSCRIPTION",
  "ESI_PRICE_BUFFER_PERCENT",
  "ESI_ADMIN_EMAILS",
  "ESI_RESEND_API_KEY",
  "ESI_EMAIL_FROM",
  "ESI_OOO_CORE_URL",
  "NEXT_PUBLIC_ESI_OOO_CORE_URL",
  "OOO_CORE_AUTH_SECRET",
  "NEXT_PUBLIC_ESI_SITE_TIER",
  "ESI_RHINO_PLUGIN_RELEASE_BASE_URL",
];

console.log("esi-main Vercel env checklist (Production + Preview):\n");
for (const key of KEYS) {
  console.log(`  [ ] ${key}`);
}
console.log(`
Source: new/esi/.env.main.local
NEXT_PUBLIC_ESI_SITE_TIER = main
ESI_PRICE_BUFFER_PERCENT = 10.1 (match esi-test)

After saving, redeploy esi-main (Vercel → Deployments → Redeploy)
or run: gh workflow run "Esi web deploy (main → esi-main)"

Stripe webhook (production): https://tryesi.com/api/billing/webhooks/stripe
`);
