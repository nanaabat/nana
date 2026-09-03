import { describe, expect, it } from "vitest";
import { planHasTimeMachineMark } from "@/lib/billing/time-machine-mark";

describe("Time Machine mark", () => {
  it("is off for free and empty plans", () => {
    expect(planHasTimeMachineMark("free")).toBe(false);
    expect(planHasTimeMachineMark(null)).toBe(false);
    expect(planHasTimeMachineMark("")).toBe(false);
  });

  it("is on for paid, beta, and staff", () => {
    expect(planHasTimeMachineMark("beta")).toBe(true);
    expect(planHasTimeMachineMark("plus")).toBe(true);
    expect(planHasTimeMachineMark("pro")).toBe(true);
    expect(planHasTimeMachineMark("pro_plus")).toBe(true);
    expect(planHasTimeMachineMark("staff")).toBe(true);
  });
});
