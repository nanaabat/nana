import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
  getZonedParts,
  listAvailableIntroSlots,
} from "@/lib/scheduling/beta-intro-slots";

vi.mock("@/lib/scheduling/beta-intro-config", () => ({
  getBetaIntroSchedulerConfig: () => ({
    hosts: ["host-a@test.com"],
    timezone: "America/New_York",
    slotMinutes: 60,
    startHour: 9,
    endHour: 12,
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    horizonDays: 7,
    maxSlots: 40,
  }),
  hostDisplayName: () => "Esi Team",
}));

describe("listAvailableIntroSlots weekends", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // Monday Jul 6, 2026 12:00 UTC
    vi.setSystemTime(new Date("2026-07-06T12:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("includes Saturday and Sunday in the open week", () => {
    const slots = listAvailableIntroSlots([], new Date(), {
      startOffsetDays: 0,
      horizonDays: 7,
    });
    const weekdays = new Set(
      slots.map((s) => getZonedParts(new Date(s.startsAt), "America/New_York").weekday),
    );
    expect(weekdays.has(6)).toBe(true); // Sat
    expect(weekdays.has(0)).toBe(true); // Sun
    expect(weekdays.has(1)).toBe(true); // Mon
  });
});
