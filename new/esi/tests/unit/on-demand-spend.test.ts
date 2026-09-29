import { describe, expect, it } from "vitest";
import { mnemAllowanceForPlan } from "@/lib/billing/mnem-allowance";
import {
  evaluateOnDemandBurn,
  onDemandLimitCents,
  onDemandMnemsUsed,
  parseOnDemandLimit,
} from "@/lib/billing/on-demand-spend";

const pro = mnemAllowanceForPlan("pro");

describe("on-demand spending", () => {
  it("accepts only the spending control values", () => {
    expect(parseOnDemandLimit("25")).toBe("25");
    expect(parseOnDemandLimit(" Unlimited ")).toBe("unlimited");
    expect(parseOnDemandLimit("15")).toBeNull();
    expect(parseOnDemandLimit(10)).toBeNull();
  });

  it("stores fixed caps as cents and leaves disabled without a ceiling", () => {
    expect(onDemandLimitCents("10")).toBe(1_000);
    expect(onDemandLimitCents("100")).toBe(10_000);
    expect(onDemandLimitCents("disabled")).toBeNull();
    expect(onDemandLimitCents("unlimited")).toBeNull();
  });

  it("counts staff as zero on-demand and overflow on a capped plan", () => {
    expect(
      onDemandMnemsUsed({
        echoUsed: 184,
        orwdUsed: 0,
        echoIncluded: null,
        orwdIncluded: null,
        unlimited: true,
      })
    ).toBe(0);
    expect(
      onDemandMnemsUsed({
        echoUsed: pro.echoIncluded! + 3,
        orwdUsed: 1,
        echoIncluded: pro.echoIncluded,
        orwdIncluded: pro.orwdIncluded,
        unlimited: false,
      })
    ).toBe(3);
  });

  it("blocks overflow when disabled and allows it when the cap is open", () => {
    const pool = {
      echoUsed: 0,
      orwdUsed: pro.orwdIncluded!,
      echoIncluded: pro.echoIncluded,
      orwdIncluded: pro.orwdIncluded,
      unlimited: false,
    };
    expect(
      evaluateOnDemandBurn({ ...pool, limit: "disabled", channel: "orwd", mnems: 1 })
    ).toMatchObject({ allowed: false, onDemand: true, reason: "disabled" });
    expect(
      evaluateOnDemandBurn({ ...pool, limit: "unlimited", channel: "orwd", mnems: 1 })
    ).toMatchObject({ allowed: true, onDemand: true });
    expect(
      evaluateOnDemandBurn({ ...pool, limit: "10", channel: "orwd", mnems: 1, billedOnDemandCents: 0 })
    ).toMatchObject({ allowed: true, onDemand: true });
    expect(
      evaluateOnDemandBurn({
        ...pool,
        limit: "10",
        channel: "orwd",
        mnems: 1,
        billedOnDemandCents: 1_000,
      })
    ).toMatchObject({ allowed: false, onDemand: true, reason: "cap" });
  });

  it("still allows a burn that fits in the included pool", () => {
    expect(
      evaluateOnDemandBurn({
        echoUsed: 10,
        orwdUsed: 0,
        echoIncluded: pro.echoIncluded,
        orwdIncluded: pro.orwdIncluded,
        unlimited: false,
        limit: "disabled",
        channel: "echo",
        mnems: 1,
      })
    ).toMatchObject({ allowed: true, onDemand: false, reason: "included" });
  });

  it("does not treat a staff seat as on-demand", () => {
    const staff = mnemAllowanceForPlan("staff");
    expect(
      evaluateOnDemandBurn({
        echoUsed: 184,
        orwdUsed: 0,
        echoIncluded: staff.echoIncluded,
        orwdIncluded: staff.orwdIncluded,
        unlimited: staff.unlimited,
        limit: "disabled",
        channel: "echo",
        mnems: 1,
      })
    ).toMatchObject({ allowed: true, onDemand: false, reason: "unlimited_plan" });
  });
});
