import { describe, expect, it } from "vitest";
import { vaultPrideStreaksFromDays } from "@/lib/projects/vault-pride-streaks";

describe("vaultPrideStreaksFromDays", () => {
  it("computes streaks from Mnem burn days", () => {
    const now = new Date("2026-09-22T15:00:00.000Z");
    const streaks = vaultPrideStreaksFromDays(
      [
        { date: "2026-09-01", count: 2 },
        { date: "2026-09-02", count: 1 },
        { date: "2026-09-03", count: 4 },
        { date: "2026-09-20", count: 1 },
        { date: "2026-09-21", count: 1 },
        { date: "2026-09-22", count: 3 },
      ],
      now
    );
    expect(streaks.activeDays).toBe(6);
    expect(streaks.longestStreakDays).toBe(3);
    expect(streaks.currentStreakDays).toBe(3);
  });
});
