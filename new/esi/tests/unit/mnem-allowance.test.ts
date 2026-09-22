import { describe, expect, it } from "vitest";
import {
  isFreeFinishMnems,
  mnemAllowanceForPlan,
  nextMnemUpgrade,
  planDisplayLabel,
  planListPriceUsd,
} from "@/lib/billing/mnem-allowance";

describe("mnemAllowanceForPlan", () => {
  it("records staff as unlimited", () => {
    const a = mnemAllowanceForPlan("staff");
    expect(a.unlimited).toBe(true);
    expect(a.recordsUsage).toBe(true);
  });

  it("maps individual ladder", () => {
    expect(planListPriceUsd("pro")).toBe(11.77);
    expect(planListPriceUsd("plus")).toBe(33.99);
    expect(planDisplayLabel("pro_plus")).toBe("Ultra");
    expect(nextMnemUpgrade("pro")?.label).toBe("Plus");
  });

  it("detects free-finish", () => {
    expect(isFreeFinishMnems(200, 200, false)).toBe(true);
    expect(isFreeFinishMnems(199, 200, false)).toBe(false);
  });
});
