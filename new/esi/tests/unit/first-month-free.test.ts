import { describe, expect, it } from "vitest";
import {
  FIRST_MONTH_FREE_TRIAL_DAYS,
  inviteGrantsFirstMonthFree,
  planAllowsFirstMonthFree,
} from "@/lib/billing/first-month-free";

describe("first-month-free", () => {
  it("only allows pro-beta", () => {
    expect(planAllowsFirstMonthFree("pro-beta")).toBe(true);
    expect(planAllowsFirstMonthFree("pro-plus")).toBe(false);
    expect(planAllowsFirstMonthFree("plus")).toBe(false);
  });

  it("requires invite flag and pro-beta plan", () => {
    expect(inviteGrantsFirstMonthFree({ first_month_free: true }, "pro-beta")).toBe(true);
    expect(inviteGrantsFirstMonthFree({ first_month_free: true }, "pro-plus")).toBe(false);
    expect(inviteGrantsFirstMonthFree({ first_month_free: false }, "pro-beta")).toBe(false);
    expect(inviteGrantsFirstMonthFree(null, "pro-beta")).toBe(false);
  });

  it("uses a 30-day trial", () => {
    expect(FIRST_MONTH_FREE_TRIAL_DAYS).toBe(30);
  });
});
