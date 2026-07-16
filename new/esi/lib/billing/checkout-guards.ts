import { env } from "@/config/env";
import { checkLandingRateLimit, clientIpKey } from "@/lib/analytics/landing-security";

/** Production hosts that must charge with live Stripe keys. */
const LIVE_BILLING_HOST_RE = /(^|\.)tryesi\.com$/i;

export function isProductionBillingHost(appUrl = env.NEXT_PUBLIC_APP_URL): boolean {
  const tier = (process.env.NEXT_PUBLIC_ESI_SITE_TIER || "").trim().toLowerCase();
  if (tier === "main") return true;
  try {
    const host = new URL(appUrl).hostname;
    return LIVE_BILLING_HOST_RE.test(host);
  } catch {
    return false;
  }
}

export function stripeKeyMode(key: string | null | undefined): "live" | "test" | "unknown" {
  const v = (key ?? "").trim();
  if (v.startsWith("sk_live") || v.startsWith("pk_live")) return "live";
  if (v.startsWith("sk_test") || v.startsWith("pk_test")) return "test";
  return "unknown";
}

export type BillingEnvGuardResult =
  | { ok: true; mode: "live" | "test" }
  | { ok: false; code: string; message: string };

/**
 * Ensures publishable + secret keys exist, match each other, and are live on
 * tryesi.com / esi-main so beta never silently charges in test mode.
 */
export function assertBillingEnvForCheckout(): BillingEnvGuardResult {
  const secret = env.STRIPE_SECRET_KEY?.trim() ?? "";
  const publishable = env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.trim() ?? "";
  const price = env.STRIPE_PRICE_BETA_MONTHLY?.trim() ?? "";

  if (!secret || !publishable || !price) {
    return {
      ok: false,
      code: "stripe_not_configured",
      message: "Billing is not configured yet",
    };
  }

  const secretMode = stripeKeyMode(secret);
  const pubMode = stripeKeyMode(publishable);
  if (secretMode === "unknown" || pubMode === "unknown") {
    return {
      ok: false,
      code: "stripe_key_invalid",
      message: "Billing keys are invalid",
    };
  }
  if (secretMode !== pubMode) {
    return {
      ok: false,
      code: "stripe_mode_mismatch",
      message: "Billing is misconfigured (key mode mismatch)",
    };
  }

  if (isProductionBillingHost() && secretMode !== "live") {
    return {
      ok: false,
      code: "stripe_test_keys_on_production",
      message: "Production billing requires live Stripe keys",
    };
  }

  return { ok: true, mode: secretMode };
}

/** Preferred GOS monthly Price ID; falls back to beta monthly during transition. */
export function resolveGosMonthlyPriceId(): string {
  return (
    env.STRIPE_PRICE_GOS_MONTHLY?.trim() ||
    env.STRIPE_PRICE_BETA_MONTHLY?.trim() ||
    ""
  );
}

/**
 * Public GOS Core checkout: same key rules as beta checkout.
 * Accepts STRIPE_PRICE_GOS_MONTHLY or beta monthly fallback.
 */
export function assertBillingEnvForGosCheckout(): BillingEnvGuardResult {
  const secret = env.STRIPE_SECRET_KEY?.trim() ?? "";
  const publishable = env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.trim() ?? "";
  const price = resolveGosMonthlyPriceId();

  if (!secret || !publishable || !price) {
    return {
      ok: false,
      code: "stripe_gos_not_configured",
      message: "GOS monthly billing is not configured yet",
    };
  }

  const secretMode = stripeKeyMode(secret);
  const pubMode = stripeKeyMode(publishable);
  if (secretMode === "unknown" || pubMode === "unknown") {
    return {
      ok: false,
      code: "stripe_key_invalid",
      message: "Billing keys are invalid",
    };
  }
  if (secretMode !== pubMode) {
    return {
      ok: false,
      code: "stripe_mode_mismatch",
      message: "Billing is misconfigured (key mode mismatch)",
    };
  }
  if (isProductionBillingHost() && secretMode !== "live") {
    return {
      ok: false,
      code: "stripe_test_keys_on_production",
      message: "Production billing requires live Stripe keys",
    };
  }
  return { ok: true, mode: secretMode };
}

export function isMissingStripeCustomerError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: string; message?: string };
  if (e.code === "resource_missing") return true;
  const msg = (e.message ?? "").toLowerCase();
  return (
    msg.includes("no such customer") ||
    (msg.includes("test mode") && msg.includes("live mode")) ||
    (msg.includes("live mode") && msg.includes("test mode"))
  );
}

/** Per-user + IP checkout start limit (incomplete intents are expensive). */
export function assertCheckoutRateLimit(params: {
  request: Request;
  userId: string;
}): void {
  const ip = clientIpKey(params.request);
  const userOk = checkLandingRateLimit(`checkout:user:${params.userId}`, 8);
  const ipOk = checkLandingRateLimit(`checkout:ip:${ip}`, 20);
  if (!userOk || !ipOk) {
    const err = new Error("checkout_rate_limited");
    err.name = "CheckoutRateLimitError";
    throw err;
  }
}
