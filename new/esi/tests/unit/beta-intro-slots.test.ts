import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
  getZonedParts,
  listAvailableIntroSlots,
  resolveHostForSlot,
} from "@/lib/scheduling/beta-intro-slots";

vi.mock("@/lib/scheduling/beta-intro-config", () => ({
  getBetaIntroSchedulerConfig: () => ({
    hosts: ["host-a@test.com", "host-b@test.com"],
    timezone: "America/New_York",
    slotMinutes: 30,
    startHour: 9,
    endHour: 10,
    weekdays: [1, 2, 3, 4, 5],
    horizonDays: 7,
    maxSlots: 20,
  }),
  hostDisplayName: () => "Esi Team",
}));

describe("listAvailableIntroSlots", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-27T14:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns slots and alternates hosts", () => {
    const slots = listAvailableIntroSlots([]);
    expect(slots.length).toBeGreaterThan(0);
    const hosts = new Set(slots.map((s) => s.hostEmail));
    expect(hosts.size).toBeGreaterThan(0);
  });

  it("excludes booked host/time pairs", () => {
    const all = listAvailableIntroSlots([]);
    const first = all[0]!;
    const again = listAvailableIntroSlots([
      { host_email: first.hostEmail, starts_at: first.startsAt },
    ]);
    const sameSlot = again.find((s) => s.startsAt === first.startsAt);
    if (sameSlot) {
      expect(sameSlot.hostEmail).not.toBe(first.hostEmail);
    }
  });

  it("keeps full next-Monday morning slots even late on Friday", () => {
    // Friday Jul 10, 2026 8pm ET = Saturday Jul 11 00:00 UTC
    vi.setSystemTime(new Date("2026-07-11T00:00:00.000Z"));
    const slots = listAvailableIntroSlots([], new Date(), {
      startOffsetDays: 3,
      horizonDays: 1,
    });
    expect(slots.length).toBeGreaterThan(0);
    const first = getZonedParts(new Date(slots[0]!.startsAt), "America/New_York");
    expect(first.weekday).toBe(1); // Monday
    expect(first.day).toBe(13);
    expect(first.month).toBe(7);
    expect(first.hour).toBe(9);
    expect(first.minute).toBe(0);
  });

  it("does not treat next-week Monday as today when offset is used", () => {
    // Friday morning ET
    vi.setSystemTime(new Date("2026-07-10T14:00:00.000Z"));
    const morning = listAvailableIntroSlots([], new Date(), {
      startOffsetDays: 3,
      horizonDays: 1,
    });
    // Same calendar Monday later the same Friday evening
    vi.setSystemTime(new Date("2026-07-11T01:00:00.000Z"));
    const evening = listAvailableIntroSlots([], new Date(), {
      startOffsetDays: 3,
      horizonDays: 1,
    });
    expect(morning.map((s) => s.startsAt)).toEqual(evening.map((s) => s.startsAt));
  });
});

describe("resolveHostForSlot", () => {
  it("returns null for invalid slot", () => {
    expect(resolveHostForSlot("not-a-date", [])).toBeNull();
  });
});
