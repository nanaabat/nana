import { describe, expect, it } from "vitest";
import {
  ASK_USD,
  BETA_GOAL_ARR_USD,
  EQUITY_PCT,
  IMPLIED_ARR_FOR_10B,
  POST_MONEY_USD,
  gapBetaArrToImplied,
  getRaiseFundMathPack,
  impliedArrForPost,
  ownershipPct,
  seattleCoInvestOwnershipTable,
} from "@/lib/finance/raise-fund-math";

describe("raise fund math identities", () => {
  it("ask / post is exactly 10%", () => {
    expect(EQUITY_PCT).toBe(10);
    expect(ASK_USD / POST_MONEY_USD).toBe(0.1);
  });

  it("ownership scales linearly with check at $10B post", () => {
    expect(ownershipPct(50_000_000, POST_MONEY_USD)).toBeCloseTo(0.5, 10);
    expect(ownershipPct(1_000_000_000, POST_MONEY_USD)).toBeCloseTo(10, 10);
  });

  it("implied ARR at 20× and 40× matches IC table", () => {
    expect(impliedArrForPost(POST_MONEY_USD, 20)).toBe(500_000_000);
    expect(impliedArrForPost(POST_MONEY_USD, 40)).toBe(250_000_000);
  });

  it("beta goal ARR is 1000 × $20 × 12", () => {
    expect(BETA_GOAL_ARR_USD).toBe(240_000);
  });

  it("gap at 40× is 1041.666…× beta goal", () => {
    const gap = gapBetaArrToImplied(250_000_000);
    expect(gap.gap_multiple).toBeCloseTo(250_000_000 / 240_000, 5);
    expect(gap.seats_at_20).toBe(1_041_667);
  });

  it("Madrona-class $50M cannot be 10% at $10B post", () => {
    const row = seattleCoInvestOwnershipTable().find((r) => r.check_usd === 50_000_000);
    expect(row?.ownership_pct).toBeCloseTo(0.5, 10);
  });

  it("pack exposes hard facts and Seattle firms that cannot lead $1B", () => {
    const pack = getRaiseFundMathPack();
    expect(pack.seattle_firms.every((f) => f.can_lead_1b === false)).toBe(true);
    expect(pack.hard_facts.length).toBeGreaterThanOrEqual(4);
    expect(IMPLIED_ARR_FOR_10B.some((r) => r.multiple_ev_sales === 7)).toBe(true);
  });
});
