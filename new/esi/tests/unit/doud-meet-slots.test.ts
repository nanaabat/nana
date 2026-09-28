import { describe, expect, it } from "vitest";
import { listMeetDoudSlots, MEET_DOUD_MINUTES } from "@/lib/doud-meet/slots";
import { zonedWallTimeToUtc } from "@/lib/scheduling/beta-intro-slots";

describe("listMeetDoudSlots", () => {
  const now = zonedWallTimeToUtc(2026, 9, 28, 9, 0, "America/New_York");

  it("offers weekday half hours and skips the weekend", () => {
    const slots = listMeetDoudSlots(now, []);
    const monday = slots.filter((slot) => slot.startsAt.startsWith("2026-09-28"));
    expect(monday.length).toBeGreaterThan(0);
    expect(monday[0]?.startsAt).toBe(zonedWallTimeToUtc(2026, 9, 28, 10, 0, "America/New_York").toISOString());
    const saturday = slots.filter((slot) => {
      const day = new Date(slot.startsAt);
      return new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short" }).format(day) === "Sat";
    });
    expect(saturday).toEqual([]);
    const first = slots[0];
    expect(first).toBeTruthy();
    expect(new Date(first!.endsAt).getTime() - new Date(first!.startsAt).getTime()).toBe(MEET_DOUD_MINUTES * 60 * 1000);
  });

  it("hides a time that is already taken", () => {
    const taken = zonedWallTimeToUtc(2026, 9, 28, 10, 0, "America/New_York").toISOString();
    const slots = listMeetDoudSlots(now, [taken]);
    expect(slots.some((slot) => slot.startsAt === taken)).toBe(false);
  });
});
