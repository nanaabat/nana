import { afterEach, describe, expect, it } from "vitest";
import {
  doudCampusSaveCardOnlyAtCheckout,
  isDoudCampusBillingDelayed,
  isDoudCampusBillingEnabled,
} from "@/lib/doud-campus/billing-delay";
import { doudCampusFreeAtCheckout } from "@/lib/doud-campus/program";

describe("Doud Campus billing delay", () => {
  afterEach(() => {
    delete process.env.ESI_DOUD_CAMPUS_BILLING_ENABLED;
  });

  it("defaults to delayed billing (no charges until enabled)", () => {
    expect(isDoudCampusBillingEnabled()).toBe(false);
    expect(isDoudCampusBillingDelayed()).toBe(true);
    expect(doudCampusSaveCardOnlyAtCheckout()).toBe(true);
    expect(doudCampusFreeAtCheckout(false)).toBe(true);
  });

  it("allows charges when ESI_DOUD_CAMPUS_BILLING_ENABLED=true", () => {
    process.env.ESI_DOUD_CAMPUS_BILLING_ENABLED = "true";
    expect(isDoudCampusBillingEnabled()).toBe(true);
    expect(doudCampusSaveCardOnlyAtCheckout()).toBe(false);
    expect(doudCampusFreeAtCheckout(false)).toBe(true);
  });
});
