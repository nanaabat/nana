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
  /** AWS GoTrue JWT HMAC secret (local ticket). Falls back to JWT_SECRET. */
  GOTRUE_JWT_SECRET: getEnv("GOTRUE_JWT_SECRET") || getEnv("JWT_SECRET"),
  /**
   * Comma-separated OOO module majors (e.g. OOO-COMMIT-1,OOO-MAP-1).
   * Empty = all modules enabled (see lib/ooo/entitlements.ts).
   */
  ESI_OOO_ENABLED_MODULES: getEnv("ESI_OOO_ENABLED_MODULES"),
  /** Optional bundle label for /api/me (e.g. echo). */
  ESI_OOO_BUNDLE_HINT: getEnv("ESI_OOO_BUNDLE_HINT"),
  /**
   * Comma-separated product SKUs the deploy sells: echo,orwd,mist,inum,trace.
   * Empty = derive from module pins (see lib/ooo/product-capabilities.ts).
   */
  ESI_OOO_PRODUCT_SKUS: getEnv("ESI_OOO_PRODUCT_SKUS"),
  /**
   * OOO Core HTTP base URL (server). Connectors use this after Esi sign-in.
   * Default local MVP: http://127.0.0.1:8080
   */
  ESI_OOO_CORE_URL: getEnv("ESI_OOO_CORE_URL"),
  /** Public copy for client hints (same default as server). */
  NEXT_PUBLIC_ESI_OOO_CORE_URL:
    getEnv("NEXT_PUBLIC_ESI_OOO_CORE_URL") || getEnv("ESI_OOO_CORE_URL"),
  /**
   * Shared HMAC secret with the hosted OOO Core (Fly). When set, /api/ooo/session
   * returns a short-lived core_token and the Core rejects untokened requests.
   */
  OOO_CORE_AUTH_SECRET: getEnv("OOO_CORE_AUTH_SECRET"),
  /** Base URL for OOO for Rhino plugin zips (rhino7.zip, rhino8.zip, rhino8-mac.zip). */
  ESI_RHINO_PLUGIN_RELEASE_BASE_URL: getEnv("ESI_RHINO_PLUGIN_RELEASE_BASE_URL"),
  ESI_RHINO_PLUGIN_RELEASE_AUTH_TOKEN: getEnv("ESI_RHINO_PLUGIN_RELEASE_AUTH_TOKEN"),
  /** Base URL for OOO for Revit plugin zips (revit2024.zip … revit2027.zip). */
  ESI_REVIT_PLUGIN_RELEASE_BASE_URL: getEnv("ESI_REVIT_PLUGIN_RELEASE_BASE_URL"),
  ESI_REVIT_PLUGIN_RELEASE_AUTH_TOKEN: getEnv("ESI_REVIT_PLUGIN_RELEASE_AUTH_TOKEN"),
  /** Base URL for OOO for Illustrator plugin zip (echo-illustrator.zip). */
  ESI_ILLUSTRATOR_PLUGIN_RELEASE_BASE_URL: getEnv("ESI_ILLUSTRATOR_PLUGIN_RELEASE_BASE_URL"),
  ESI_ILLUSTRATOR_PLUGIN_RELEASE_AUTH_TOKEN: getEnv("ESI_ILLUSTRATOR_PLUGIN_RELEASE_AUTH_TOKEN"),
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: getEnv(
    "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY"
  ),
  /** Server-only Stripe secret key. */
  STRIPE_SECRET_KEY: getEnv("STRIPE_SECRET_KEY"),
  /** Legacy / Pro Beta catalog Price ID. */
  STRIPE_PRICE_BETA_MONTHLY: getEnv("STRIPE_PRICE_BETA_MONTHLY"),
  /** Legacy GOS catalog Price ID (Pro preferred). */
  STRIPE_PRICE_GOS_MONTHLY: getEnv("STRIPE_PRICE_GOS_MONTHLY"),
  /** Individual Pro flat monthly ($22.99). */
  STRIPE_PRICE_PRO_MONTHLY: getEnv("STRIPE_PRICE_PRO_MONTHLY"),
  /** Individual Pro Beta flat monthly ($33.99). */
  STRIPE_PRICE_PRO_BETA_MONTHLY: getEnv("STRIPE_PRICE_PRO_BETA_MONTHLY"),
  /** Individual Pro+ flat monthly ($66.99). */
  STRIPE_PRICE_PRO_PLUS_MONTHLY: getEnv("STRIPE_PRICE_PRO_PLUS_MONTHLY"),
  /** Individual Plus flat monthly ($200.99). */
  STRIPE_PRICE_PLUS_MONTHLY: getEnv("STRIPE_PRICE_PLUS_MONTHLY"),
  /**
   * Optional revenue margin for legacy fee-aware checkouts (Teams).
   * Individual Pro ladder is always flat (ignores this).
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
   * Comma-separated emails allowed to Feature-promote a flag ring to `public`.
   * Distinct from ESI_ADMIN_EMAILS / Products admins (earlier rings). Empty = nobody.
   */
  ESI_FEATURE_RELEASE_OWNERS: getEnv("ESI_FEATURE_RELEASE_OWNERS"),
  /**
   * ISO timestamp of the last successful GitHub Promote to tryesi.com.
   * Used as evidence before Feature-promote to `public` (alt: release_promote_events table).
   */
  ESI_LAST_TRYESI_PROMOTE_AT: getEnv("ESI_LAST_TRYESI_PROMOTE_AT"),
  /**
   * Comma-separated invite codes that grant beta access without Stripe (owner / QA testing).
   * Example: ESI-PILOT-TEST
   */
  ESI_BETA_COMPLIMENTARY_CODES: getEnv("ESI_BETA_COMPLIMENTARY_CODES"),
  /** Resend API key for transactional email (beta invites). */
  ESI_RESEND_API_KEY: getEnv("ESI_RESEND_API_KEY"),
  /** From address for Resend, e.g. Esi <hello@yourdomain.com> */
  ESI_EMAIL_FROM: getEnv("ESI_EMAIL_FROM"),
  /** Optional cohort filter when allocating invite codes from the pool. */
  ESI_BETA_INVITE_COHORT: getEnv("ESI_BETA_INVITE_COHORT"),
  /** Comma-separated hosts for in-house beta intro scheduling (defaults to ESI_ADMIN_EMAILS). */
  ESI_BETA_SCHEDULER_HOSTS: getEnv("ESI_BETA_SCHEDULER_HOSTS"),
  /** IANA timezone for intro call slots, e.g. America/New_York */
  ESI_BETA_SCHEDULER_TIMEZONE: getEnv("ESI_BETA_SCHEDULER_TIMEZONE"),
  /** Slot length in minutes (default 30). */
  ESI_BETA_SCHEDULER_SLOT_MINUTES: getEnv("ESI_BETA_SCHEDULER_SLOT_MINUTES"),
  /** Business hours start (0-23, default 9). */
  ESI_BETA_SCHEDULER_START_HOUR: getEnv("ESI_BETA_SCHEDULER_START_HOUR"),
  /** Business hours end (0-23, default 17). */
  ESI_BETA_SCHEDULER_END_HOUR: getEnv("ESI_BETA_SCHEDULER_END_HOUR"),
  /** Comma-separated weekdays 0=Sun … 6=Sat (default 1,2,3,4,5). */
  ESI_BETA_SCHEDULER_DAYS: getEnv("ESI_BETA_SCHEDULER_DAYS"),
  /** How many days ahead to offer slots (default 21). */
  ESI_BETA_SCHEDULER_HORIZON_DAYS: getEnv("ESI_BETA_SCHEDULER_HORIZON_DAYS"),
  /** Max slots returned per request (default 48). */
  ESI_BETA_SCHEDULER_MAX_SLOTS: getEnv("ESI_BETA_SCHEDULER_MAX_SLOTS"),
  /** Soft-hold TTL in minutes when an applicant picks a slot (default 8). */
  ESI_BETA_SLOT_HOLD_MINUTES: getEnv("ESI_BETA_SLOT_HOLD_MINUTES"),
  /** Careers first-interview length in minutes (default 120). */
  ESI_CAREERS_INTERVIEW_1_MINUTES: getEnv("ESI_CAREERS_INTERVIEW_1_MINUTES"),
  /** Careers later-round interview length in minutes (default 60). */
  ESI_CAREERS_INTERVIEW_LATER_MINUTES: getEnv("ESI_CAREERS_INTERVIEW_LATER_MINUTES"),
  /** Secret for signing host calendar ICS tokens (optional; falls back to service role prefix). */
  ESI_BETA_CALENDAR_SECRET: getEnv("ESI_BETA_CALENDAR_SECRET"),
  /** E.164 digits for WhatsApp / SMS team shortcuts in chat, e.g. 15551234567 */
  ESI_CHAT_WHATSAPP_E164: getEnv("ESI_CHAT_WHATSAPP_E164"),
  /** Optional separate SMS/iMessage number; falls back to WhatsApp number */
  ESI_CHAT_SMS_E164: getEnv("ESI_CHAT_SMS_E164"),
  /** Default video room URL (Google Meet new room or Daily.co link) */
  ESI_CHAT_VIDEO_MEET_URL: getEnv("ESI_CHAT_VIDEO_MEET_URL"),
  /** Twilio Account SID for beta Zoom reminder SMS (optional). */
  ESI_TWILIO_ACCOUNT_SID: getEnv("ESI_TWILIO_ACCOUNT_SID"),
  /** Twilio Auth Token (optional). */
  ESI_TWILIO_AUTH_TOKEN: getEnv("ESI_TWILIO_AUTH_TOKEN"),
  /** Twilio from number in E.164, e.g. +15551234567 */
  ESI_TWILIO_FROM_NUMBER: getEnv("ESI_TWILIO_FROM_NUMBER"),
  /**
   * Bearer secret for /api/cron/issue-prompts and /api/cron/weekly-checkin.
   * Required in production for scheduled Issue Care emails.
   */
  ESI_CRON_SECRET: getEnv("ESI_CRON_SECRET"),
  /** HMAC secret for Issue Care form deep links in emails. */
  ESI_ISSUE_FORM_SECRET: getEnv("ESI_ISSUE_FORM_SECRET"),
  /**
   * "1" enables test-window / weekly Issue Care prompt emails on this deploy.
   * Keep unset on preview so testers are not emailed from non-prod.
   */
  ESI_ISSUE_PROMPTS_ENABLED: getEnv("ESI_ISSUE_PROMPTS_ENABLED"),
  /**
   * "1" allows /api/cron/host-health to run checks on this deploy.
   * Keep unset until the outage pilot is agreed. Admin dry-run does not need this.
   */
  ESI_HOST_HEALTH_ENABLED: getEnv("ESI_HOST_HEALTH_ENABLED"),
  /**
   * "1" lets host-health cron email ESI_ADMIN_EMAILS and open Ops/Issue Care rows.
   * Keep unset during dry-run evaluation. Never enables remediations.
   */
  ESI_HOST_HEALTH_ALERT: getEnv("ESI_HOST_HEALTH_ALERT"),
  /**
   * "1" enables Chronicle AI (LLM Ask / RAG). Default off — Desktop Ask stays keyword help.
   * Do not enable until prompt/data isolation and tool allowlists are reviewed.
   */
  ESI_CHRONICLE_AI_ENABLED: getEnv("ESI_CHRONICLE_AI_ENABLED"),
  /**
   * "1" allows training/fine-tune ingest of user content. Keep unset; requires AI enabled + consent.
   */
  ESI_CHRONICLE_TRAINING_INGEST: getEnv("ESI_CHRONICLE_TRAINING_INGEST"),
  /**
   * Optional 32-byte key for platform DM at-rest encryption (64 hex chars, or base64 of 32 bytes).
   * When unset, a key is derived from SUPABASE_SERVICE_ROLE_KEY so DMs still encrypt in deploy envs.
   */
  ESI_DM_ENCRYPTION_KEY: getEnv("ESI_DM_ENCRYPTION_KEY"),
  /**
   * "1" allows POST /api/dood/hey even when the hey_dood ring is off.
   * Leave unset on tryesi until the teacher is proven.
   */
  ESI_HEY_DOOD: getEnv("ESI_HEY_DOOD"),
  /** Server-only key for our vision teacher. Never ship this in Dood. */
  ESI_HEY_DOOD_API_KEY: getEnv("ESI_HEY_DOOD_API_KEY"),
  /** OpenAI-compatible base, default https://api.openai.com/v1 */
  ESI_HEY_DOOD_API_BASE: getEnv("ESI_HEY_DOOD_API_BASE"),
  /** Vision model id. Default gpt-4o-mini. */
  ESI_HEY_DOOD_MODEL: getEnv("ESI_HEY_DOOD_MODEL"),
  /** Optional deep vision model when the router picks a longer teach (staging). */
  ESI_HEY_DOOD_DEEP_MODEL: getEnv("ESI_HEY_DOOD_DEEP_MODEL"),
  /**
   * Neural voice for Doud replies. openai (default when a key exists), elevenlabs, or off.
   * Empty uses OpenAI with ESI_HEY_DOOD_TTS_API_KEY or ESI_HEY_DOOD_API_KEY.
   * off forces the host back to local speech.
   */
  ESI_HEY_DOOD_TTS: getEnv("ESI_HEY_DOOD_TTS"),
  /** ElevenLabs key, or an OpenAI key when it should not share the vision key. */
  ESI_HEY_DOOD_TTS_API_KEY: getEnv("ESI_HEY_DOOD_TTS_API_KEY"),
  /** OpenAI voice id (default coral) or an ElevenLabs voice id. */
  ESI_HEY_DOOD_TTS_VOICE: getEnv("ESI_HEY_DOOD_TTS_VOICE"),
  /** gpt-4o-mini-tts, or an ElevenLabs model id. */
  ESI_HEY_DOOD_TTS_MODEL: getEnv("ESI_HEY_DOUD_TTS_MODEL"),
  /** OpenAI-compatible or ElevenLabs base URL. */
  ESI_HEY_DOOD_TTS_BASE: getEnv("ESI_HEY_DOOD_TTS_BASE"),
  /**
   * "1" allows POST /api/dood/stt/session when doud_cloud_stt ring is off (dev only).
   */
  ESI_DOUD_STT: getEnv("ESI_DOUD_STT"),
  /** Server-only key for future cloud STT proxy. Never ship in Dood. */
  ESI_DOUD_STT_API_KEY: getEnv("ESI_DOUD_STT_API_KEY"),
};
