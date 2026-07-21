import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
  daysLeftInWeekIncludingToday,
  filterFutureKickoffSlots,
  joinBetaHorizonDays,
  joinBetaSlotsUrl,
  weekMondayKey,
} from "@/lib/beta/join-beta-slots";

vi.mock("@/lib/scheduling/beta-intro-config", () => ({
  getBetaIntroSchedulerConfig: () => ({
    hosts: ["host@test.com"],
    timezone: "America/New_York",
    slotMinutes: 60,
    startHour: 9,
    endHour: 21,
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    horizonDays: 7,
    maxSlots: 250,
  }),
}));

describe("join-beta slot window", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("from Tuesday covers rest of this week + next week (13 days)", () => {
    // Tue Jul 21, 2026 14:00 UTC = 10:00 ET
    vi.setSystemTime(new Date("2026-07-21T14:00:00.000Z"));
    expect(daysLeftInWeekIncludingToday()).toBe(6);
    expect(joinBetaHorizonDays()).toBe(13);
    expect(joinBetaSlotsUrl()).toBe(
      "/api/beta/intro-slots?startOffsetDays=0&horizonDays=13",
    );
  });

  it("from Monday covers 14 days (this week + next)", () => {
    // Mon Jul 20, 2026 14:00 UTC = 10:00 ET
    vi.setSystemTime(new Date("2026-07-20T14:00:00.000Z"));
    expect(daysLeftInWeekIncludingToday()).toBe(7);
    expect(joinBetaHorizonDays()).toBe(14);
  });

  it("from Sunday covers today + next week (8 days)", () => {
    // Sun Jul 26, 2026 14:00 UTC = 10:00 ET
    vi.setSystemTime(new Date("2026-07-26T14:00:00.000Z"));
    expect(daysLeftInWeekIncludingToday()).toBe(1);
    expect(joinBetaHorizonDays()).toBe(8);
  });

  it("weekMondayKey normalizes Sun back to prior Monday", () => {
    // Sunday Jul 26, 2026 weekday 0 → Monday Jul 20
    expect(weekMondayKey(2026, 7, 26, 0)).toBe("2026-07-20");
    expect(weekMondayKey(2026, 7, 21, 2)).toBe("2026-07-20");
  });

  it("filterFutureKickoffSlots drops past days and times inside the lead window", () => {
    // Tue Jul 21, 2026 5:00 PM ET = 21:00 UTC
    const now = new Date("2026-07-21T21:00:00.000Z");
    const slots = [
      { startsAt: "2026-07-20T22:00:00.000Z" }, // Mon 6pm ET (past day)
      { startsAt: "2026-07-21T17:00:00.000Z" }, // Tue 1pm ET (past today)
      { startsAt: "2026-07-21T22:00:00.000Z" }, // Tue 6pm ET (inside 2h lead at 5pm)
      { startsAt: "2026-07-21T23:00:00.000Z" }, // Tue 7pm ET (ok)
      { startsAt: "2026-07-22T22:00:00.000Z" }, // Wed 6pm ET (ok)
    ];
    const open = filterFutureKickoffSlots(slots, now);
    expect(open.map((s) => s.startsAt)).toEqual([
      "2026-07-21T23:00:00.000Z",
      "2026-07-22T22:00:00.000Z",
    ]);
  });
});
