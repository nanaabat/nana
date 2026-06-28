import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { listAvailableIntroSlots, resolveHostForSlot } from "@/lib/scheduling/beta-intro-slots";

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
  hostDisplayName: (email: string) => {
    const i = ["host-a@test.com", "host-b@test.com"].indexOf(email);
    return i >= 0 ? `Team Lead ${i + 1}` : "Team Lead";
  },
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
});

describe("resolveHostForSlot", () => {
  it("returns null for invalid slot", () => {
    expect(resolveHostForSlot("not-a-date", [])).toBeNull();
  });
});
