import { describe, expect, it } from "vitest";
import { planPaidMarkTier, paidMarkTitle } from "@/lib/billing/paid-plan-mark";

describe("paid plan mark tiers", () => {
  it("hides free", () => {
    expect(planPaidMarkTier("free")).toBeNull();
    expect(planPaidMarkTier(null)).toBeNull();
  });

  it("maps paid seats to distinct tiers", () => {
    expect(planPaidMarkTier("plus")).toBe("plus");
    expect(planPaidMarkTier("pro")).toBe("pro");
    expect(planPaidMarkTier("pro_plus")).toBe("pro_plus");
    expect(planPaidMarkTier("beta")).toBe("beta");
    expect(planPaidMarkTier("staff")).toBe("staff");
  });

  it("titles match tiers", () => {
    expect(paidMarkTitle("pro_plus")).toBe("Pro+");
    expect(paidMarkTitle("staff")).toBe("Staff");
  });
});
