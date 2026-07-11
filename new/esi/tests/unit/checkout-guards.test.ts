import { describe, expect, test, vi, beforeEach, afterEach } from "vitest";

describe("checkout guards", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("detects missing / cross-mode Stripe customer errors", async () => {
    const { isMissingStripeCustomerError } = await import("@/lib/billing/checkout-guards");
    expect(isMissingStripeCustomerError({ code: "resource_missing" })).toBe(true);
    expect(
      isMissingStripeCustomerError({
        message:
          "No such customer: 'cus_x'; a similar object exists in test mode, but a live mode key was used",
      })
    ).toBe(true);
    expect(isMissingStripeCustomerError({ message: "card_declined" })).toBe(false);
  });

  test("rejects test Stripe keys on tryesi production hosts", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://tryesi.com");
    vi.stubEnv("NEXT_PUBLIC_ESI_SITE_TIER", "main");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_abc");
    vi.stubEnv("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", "pk_test_abc");
    vi.stubEnv("STRIPE_PRICE_BETA_MONTHLY", "price_abc");
    const { assertBillingEnvForCheckout } = await import("@/lib/billing/checkout-guards");
    const result = assertBillingEnvForCheckout();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("stripe_test_keys_on_production");
    }
  });

  test("accepts matching live keys on tryesi production", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://tryesi.com");
    vi.stubEnv("NEXT_PUBLIC_ESI_SITE_TIER", "main");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_abc");
    vi.stubEnv("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", "pk_live_abc");
    vi.stubEnv("STRIPE_PRICE_BETA_MONTHLY", "price_abc");
    const { assertBillingEnvForCheckout } = await import("@/lib/billing/checkout-guards");
    const result = assertBillingEnvForCheckout();
    expect(result).toEqual({ ok: true, mode: "live" });
  });

  test("rejects publishable/secret mode mismatch", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://esi-test.vercel.app");
    vi.stubEnv("NEXT_PUBLIC_ESI_SITE_TIER", "test");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_abc");
    vi.stubEnv("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", "pk_test_abc");
    vi.stubEnv("STRIPE_PRICE_BETA_MONTHLY", "price_abc");
    const { assertBillingEnvForCheckout } = await import("@/lib/billing/checkout-guards");
    const result = assertBillingEnvForCheckout();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("stripe_mode_mismatch");
    }
  });
});
