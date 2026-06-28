/**
 * All env vars read through this file. Add validation when Supabase/Stripe are wired.
 * See docs/esi-code-structure-quick-reference.md.
 */

function getEnv(key: string): string {
  const v = process.env[key];
  if (v == null || v === "") return "";
  return v;
}

export const env = {
  NEXT_PUBLIC_APP_URL: getEnv("NEXT_PUBLIC_APP_URL") || "http://localhost:3000",
  NEXT_PUBLIC_SUPABASE_URL: getEnv("NEXT_PUBLIC_SUPABASE_URL"),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: getEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
  /** Server-only: optional; improves desktop sign-in handoff (finalize) on some RLS setups. */
  SUPABASE_SERVICE_ROLE_KEY: getEnv("SUPABASE_SERVICE_ROLE_KEY"),
  /**
   * Comma-separated OOO module majors (e.g. OOO-COMMIT-1,OOO-MAP-1).
   * Empty = all modules enabled (see lib/ooo/entitlements.ts).
   */
  ESI_OOO_ENABLED_MODULES: getEnv("ESI_OOO_ENABLED_MODULES"),
  /** Optional bundle label for /api/me (e.g. echo). */
  ESI_OOO_BUNDLE_HINT: getEnv("ESI_OOO_BUNDLE_HINT"),
  /**
   * OOO Core HTTP base URL (server). Connectors use this after Esi sign-in.
   * Default local MVP: http://127.0.0.1:8080
   */
  ESI_OOO_CORE_URL: getEnv("ESI_OOO_CORE_URL"),
  /** Public copy for client hints (same default as server). */
  NEXT_PUBLIC_ESI_OOO_CORE_URL:
    getEnv("NEXT_PUBLIC_ESI_OOO_CORE_URL") || getEnv("ESI_OOO_CORE_URL"),
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: getEnv(
    "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY"
  ),
  /** Server-only Stripe secret key. */
  STRIPE_SECRET_KEY: getEnv("STRIPE_SECRET_KEY"),
  /** Stripe Price ID for Esi Beta Access ($20/mo). */
  STRIPE_PRICE_BETA_MONTHLY: getEnv("STRIPE_PRICE_BETA_MONTHLY"),
  /**
   * Optional revenue margin baked into the charged price as a "Service fee"
   * (NOT tax). A number like "5" adds 5% on top of the base price. Empty/0
   * disables it. Capped at 50% for safety.
   */
  ESI_PRICE_BUFFER_PERCENT: getEnv("ESI_PRICE_BUFFER_PERCENT"),
  /** Stripe Price ID for Esi Beta annual (optional). */
  STRIPE_PRICE_BETA_YEARLY: getEnv("STRIPE_PRICE_BETA_YEARLY"),
  /** Stripe webhook signing secret (whsec_...). */
  STRIPE_WEBHOOK_SECRET: getEnv("STRIPE_WEBHOOK_SECRET"),
  /**
   * Paid beta: require active subscription for OOO connect.
   * "1" = always require; "0" = never; unset = require when STRIPE_SECRET_KEY set.
   */
  ESI_BETA_REQUIRE_SUBSCRIPTION: getEnv("ESI_BETA_REQUIRE_SUBSCRIPTION"),
  /** Comma-separated admin emails for beta metrics API. */
  ESI_ADMIN_EMAILS: getEnv("ESI_ADMIN_EMAILS"),
  /**
   * Comma-separated invite codes that grant beta access without Stripe (owner / QA testing).
   * Example: ESI-PILOT-TEST
   */
  ESI_BETA_COMPLIMENTARY_CODES: getEnv("ESI_BETA_COMPLIMENTARY_CODES"),
  /** Resend API key for transactional email (beta invites). */
  ESI_RESEND_API_KEY: getEnv("ESI_RESEND_API_KEY"),
  /** From address for Resend, e.g. Esi <beta@yourdomain.com> */
  ESI_EMAIL_FROM: getEnv("ESI_EMAIL_FROM"),
  /** Optional cohort filter when allocating invite codes from the pool. */
  ESI_BETA_INVITE_COHORT: getEnv("ESI_BETA_INVITE_COHORT"),
  /** Open calendar URL for beta intro calls (Cal.com, Calendly, Google Appointment, etc.). */
  ESI_BETA_CALENDAR_URL: getEnv("ESI_BETA_CALENDAR_URL"),
  /** Public calendar link (same as above; used on client embed). */
  NEXT_PUBLIC_ESI_BETA_CALENDAR_URL:
    getEnv("NEXT_PUBLIC_ESI_BETA_CALENDAR_URL") || getEnv("ESI_BETA_CALENDAR_URL"),
};
