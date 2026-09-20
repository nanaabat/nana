import { describe, expect, it } from "vitest";
import { formatSpendLabel, pulseTimePills, totalSpendMinutes } from "@/lib/ii1/pulse-time-spend";

describe("pulse time spend pills", () => {
  it("turns pulse days and moments into 12 month pills, not a week grid", () => {
    const pills = pulseTimePills({
      year: 2026,
      days: [
        { date: "2026-01-04", count: 3 },
        { date: "2026-01-05", events: 2 },
        { date: "2025-12-31", count: 9 },
      ],
      moments: [{ createdAt: "2026-03-12T12:00:00.000Z" }, { createdAt: "2026-03-20T12:00:00.000Z" }],
    });
    expect(pills).toHaveLength(12);
    expect(pills[0].month).toBe("Jan");
    expect(pills[0].minutes).toBe(100);
    expect(pills[0].label).toBe("1.7h");
    expect(pills[0].level).toBe(2);
    expect(pills[2].minutes).toBe(60);
    expect(pills[2].label).toBe("1h");
    expect(totalSpendMinutes(pills)).toBe(160);
    expect(formatSpendLabel(40)).toBe("40m");
  });
});
