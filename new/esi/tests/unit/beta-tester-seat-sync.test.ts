import { describe, expect, test } from "vitest";
import {
  hasActiveStripeSeat,
  isSubscriptionPeriodOpen,
  isSubscriptionRowActive,
} from "@/lib/billing/require-subscription";
import { BETA_PROGRAM_MONTH_DAYS } from "@/lib/issues/types";

describe("beta tester seat / program alignment", () => {
  test("program month constant stays 30 days", () => {
    expect(BETA_PROGRAM_MONTH_DAYS).toBe(30);
  });

  test("continue-style extension starts from max(now, prior end)", () => {
    const now = Date.parse("2026-09-19T12:00:00.000Z");
    const priorEnd = Date.parse("2026-08-19T00:00:00.000Z");
    const base = Math.max(now, priorEnd);
    const nextEnd = new Date(base + BETA_PROGRAM_MONTH_DAYS * 24 * 60 * 60 * 1000);
    expect(nextEnd.toISOString()).toBe("2026-10-19T12:00:00.000Z");
    expect(isSubscriptionPeriodOpen(nextEnd.toISOString(), now)).toBe(true);
  });

  test("Stripe period end advances an expired program window", async () => {
    const { nextProgramEndFromStripe } = await import(
      "@/lib/billing/beta-program-period"
    );
    expect(
      nextProgramEndFromStripe({
        programEndsAt: "2026-08-19T00:00:00.000Z",
        stripePeriodEnd: "2026-10-19T12:00:00.000Z",
      }),
    ).toBe("2026-10-19T12:00:00.000Z");
  });

  test("Stripe period end does not shorten a longer program window", async () => {
    const { nextProgramEndFromStripe } = await import(
      "@/lib/billing/beta-program-period"
    );
    expect(
      nextProgramEndFromStripe({
        programEndsAt: "2026-11-15T00:00:00.000Z",
        stripePeriodEnd: "2026-10-19T12:00:00.000Z",
      }),
    ).toBe("2026-11-15T00:00:00.000Z");
  });

  test("expired complimentary seat blocks access even if status still active", () => {
    const now = Date.parse("2026-09-19T12:00:00.000Z");
    expect(
      isSubscriptionRowActive(
        {
          status: "active",
          stripe_subscription_id: null,
          current_period_end: "2026-08-19T00:00:00.000Z",
        },
        now,
      ),
    ).toBe(false);
  });

  test("renewed complimentary seat through program end restores access", () => {
    const now = Date.parse("2026-09-19T12:00:00.000Z");
    expect(
      isSubscriptionRowActive(
        {
          status: "active",
          stripe_subscription_id: null,
          current_period_end: "2026-10-19T12:00:00.000Z",
        },
        now,
      ),
    ).toBe(true);
  });

  test("canceled complimentary seat stays inactive until reactivated", () => {
    const now = Date.parse("2026-09-19T12:00:00.000Z");
    expect(
      isSubscriptionRowActive(
        {
          status: "canceled",
          stripe_subscription_id: null,
          current_period_end: "2026-10-19T12:00:00.000Z",
        },
        now,
      ),
    ).toBe(false);
  });

  test("stale Stripe customer id alone is not an active Stripe seat", () => {
    expect(
      hasActiveStripeSeat({
        status: "canceled",
        stripe_subscription_id: null,
        current_period_end: "2026-08-01T00:00:00.000Z",
      }),
    ).toBe(false);
  });

  test("active Stripe subscription counts as an active Stripe seat", () => {
    expect(
      hasActiveStripeSeat({
        status: "active",
        stripe_subscription_id: "sub_live",
        current_period_end: "2026-10-19T12:00:00.000Z",
      }),
    ).toBe(true);
  });
});
