import { describe, expect, it } from "vitest";
import {
  addCivilDays,
  formatUpcomingTestSession,
  listUpcomingTestSessions,
} from "@/lib/beta/upcoming-test-sessions";

describe("upcoming test sessions", () => {
  it("adds civil days without timezone drift", () => {
    expect(addCivilDays("2026-07-21", 1)).toBe("2026-07-22");
    expect(addCivilDays("2026-07-31", 1)).toBe("2026-08-01");
  });

  it("returns the next dated slots after now", () => {
    // Tuesday Jul 21 2026 09:00 ET = 13:00 UTC
    const now = new Date("2026-07-21T13:00:00.000Z");
    const sessions = listUpcomingTestSessions(
      [
        { weekday: 2, hour: 10 }, // today later
        { weekday: 4, hour: 14 }, // Thursday
        { weekday: 2, hour: 9 }, // already past today
      ],
      now,
      3,
    );
    expect(sessions).toHaveLength(3);
    expect(sessions[0]?.etDate).toBe("2026-07-21");
    expect(sessions[0]?.hour).toBe(10);
    expect(sessions[1]?.etDate).toBe("2026-07-23");
    expect(sessions[1]?.hour).toBe(14);
    expect(sessions[2]?.etDate).toBe("2026-07-28");
    expect(sessions[2]?.hour).toBe(9);
  });

  it("formats a concrete date and hour range", () => {
    const [session] = listUpcomingTestSessions(
      [{ weekday: 2, hour: 10 }],
      new Date("2026-07-21T13:00:00.000Z"),
      1,
    );
    expect(session).toBeTruthy();
    expect(formatUpcomingTestSession(session!)).toMatch(
      /Tuesday, July 21 · 10:00 AM-11:00 AM ET/,
    );
  });

  it("returns empty when no windows", () => {
    expect(listUpcomingTestSessions([], new Date(), 5)).toEqual([]);
  });
});
