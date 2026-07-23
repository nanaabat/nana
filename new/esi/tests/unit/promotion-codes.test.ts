import { describe, expect, test } from "vitest";
import { normalizePromotionCode } from "@/lib/billing/promotion-codes";

describe("normalizePromotionCode", () => {
  test("trims and uppercases", () => {
    expect(normalizePromotionCode("  esi-beta-month1  ")).toBe("ESI-BETA-MONTH1");
  });

  test("empty becomes empty", () => {
    expect(normalizePromotionCode(null)).toBe("");
    expect(normalizePromotionCode(undefined)).toBe("");
    expect(normalizePromotionCode("   ")).toBe("");
  });
});
