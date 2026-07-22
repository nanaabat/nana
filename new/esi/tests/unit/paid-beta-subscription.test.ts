import { describe, expect, test, vi, beforeEach, afterEach } from "vitest";

describe("paid beta subscription gating", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("requires subscription when STRIPE_SECRET_KEY is set", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x");
    vi.stubEnv("ESI_BETA_REQUIRE_SUBSCRIPTION", "");
    const { shouldRequirePaidSubscription } = await import("@/lib/billing/require-subscription");
    expect(shouldRequirePaidSubscription()).toBe(true);
  });

  test("skips subscription when explicitly disabled", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x");
    vi.stubEnv("ESI_BETA_REQUIRE_SUBSCRIPTION", "0");
    const { shouldRequirePaidSubscription, resolveOooAccess } = await import(
      "@/lib/billing/require-subscription"
    );
    expect(shouldRequirePaidSubscription()).toBe(false);
    expect(
      resolveOooAccess({
        requireSubscription: false,
        subscription: null,
        hasCommitModule: true,
      }).ready
    ).toBe(true);
  });

  test("blocks connect when subscription inactive", async () => {
    const { resolveOooAccess } = await import("@/lib/billing/require-subscription");
    const result = resolveOooAccess({
      requireSubscription: true,
      subscription: { status: "canceled", active: false, current_period_end: null, plan: "beta" },
      hasCommitModule: true,
    });
    expect(result.ready).toBe(false);
    expect(result.block_reason).toBe("subscription_inactive");
  });

  test("allows connect when subscription active", async () => {
    const { resolveOooAccess } = await import("@/lib/billing/require-subscription");
    const result = resolveOooAccess({
      requireSubscription: true,
      subscription: {
        status: "active",
        active: true,
        current_period_end: "2026-07-01T00:00:00.000Z",
        plan: "beta",
      },
      hasCommitModule: true,
    });
    expect(result.ready).toBe(true);
  });

  test("allows connect for staff without payment", async () => {
    const { resolveOooAccess } = await import("@/lib/billing/require-subscription");
    const result = resolveOooAccess({
      requireSubscription: true,
      subscription: null,
      hasCommitModule: true,
      isStaff: true,
    });
    expect(result.ready).toBe(true);
  });

  test("allows staff even when commit module missing", async () => {
    const { resolveOooAccess } = await import("@/lib/billing/require-subscription");
    const result = resolveOooAccess({
      requireSubscription: true,
      subscription: null,
      hasCommitModule: false,
      isStaff: true,
    });
    expect(result.ready).toBe(true);
  });

  test("complimentary row is inactive after period end", async () => {
    const { isSubscriptionRowActive, subscriptionSummaryFromRow } = await import(
      "@/lib/billing/require-subscription"
    );
    const now = Date.parse("2026-08-02T12:00:00.000Z");
    const row = {
      user_id: "u1",
      stripe_customer_id: null,
      stripe_subscription_id: null,
      status: "active" as const,
      current_period_end: "2026-08-01T00:00:00.000Z",
      invite_code_id: null,
      canceled_at: null,
      product: "pro-beta",
      created_at: "2026-07-01T00:00:00.000Z",
      updated_at: "2026-07-01T00:00:00.000Z",
    };
    expect(isSubscriptionRowActive(row, now)).toBe(false);
    expect(subscriptionSummaryFromRow(row, now)?.active).toBe(false);
  });

  test("complimentary row stays active before period end", async () => {
    const { isSubscriptionRowActive } = await import("@/lib/billing/require-subscription");
    const now = Date.parse("2026-07-21T12:00:00.000Z");
    expect(
      isSubscriptionRowActive(
        {
          status: "active",
          stripe_subscription_id: null,
          current_period_end: "2026-08-01T00:00:00.000Z",
        },
        now
      )
    ).toBe(true);
  });

  test("stripe-managed row ignores past period end when status active", async () => {
    const { isSubscriptionRowActive } = await import("@/lib/billing/require-subscription");
    const now = Date.parse("2026-08-02T12:00:00.000Z");
    expect(
      isSubscriptionRowActive(
        {
          status: "active",
          stripe_subscription_id: "sub_123",
          current_period_end: "2026-08-01T00:00:00.000Z",
        },
        now
      )
    ).toBe(true);
  });
});
