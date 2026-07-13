import { describe, expect, it } from "vitest";
import {
  PULSE_YEAR_START,
  pulseYearOptions,
  yearsFromPulse,
} from "@/lib/morpho/ii1-profile-data";

describe("pulseYearOptions", () => {
  it("starts at 2026 and includes only through the given year", () => {
    expect(PULSE_YEAR_START).toBe(2026);
    expect(pulseYearOptions(2026)).toEqual([2026]);
    expect(pulseYearOptions(2027)).toEqual([2027, 2026]);
    expect(pulseYearOptions(2028)).toEqual([2028, 2027, 2026]);
  });

  it("does not go below the product start year when now is earlier", () => {
    expect(pulseYearOptions(2025)).toEqual([2026]);
  });
});

describe("yearsFromPulse", () => {
  it("ignores pre-2026 activity and keeps newest-first order", () => {
    const years = yearsFromPulse(
      {
        days: [
          { date: "2021-06-01", count: 2, events: 2 },
          { date: "2026-03-15", count: 1, events: 1 },
        ],
      },
      [{ createdAt: "2024-01-01T00:00:00.000Z" } as never],
      [{ last_state_at: "2025-12-01T00:00:00.000Z" } as never],
    );
    expect(years.every((y) => y >= 2026)).toBe(true);
    expect(years[0]).toBeGreaterThanOrEqual(years[years.length - 1]!);
    expect(years).toContain(2026);
    expect(years).not.toContain(2021);
    expect(years).not.toContain(2024);
    expect(years).not.toContain(2025);
  });
});
