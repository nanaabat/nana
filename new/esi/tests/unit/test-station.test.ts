import { describe, expect, it } from "vitest";
import {
  expandTestStationSessions,
  etInstantForHour,
} from "@/lib/beta/test-station";
import { etParts } from "@/lib/issues/et-time";

describe("test station", () => {
  it("resolves an ET hour to that civil date", () => {
    const d = etInstantForHour("2026-07-13", 19);
    const p = etParts(d);
    expect(p.dateStr).toBe("2026-07-13");
    expect(p.hour).toBe(19);
  });

  it("expands overlapping tester windows onto the same hour", () => {
    const sessions = expandTestStationSessions({
      fromIso: "2026-07-13T00:00:00.000Z",
      toIso: "2026-07-14T12:00:00.000Z",
      marks: [
        {
          id: "1",
          email: "a@example.com",
          beta_request_id: null,
          et_date: "2026-07-13",
          hour: 19,
          pre_test_sent_at: null,
          marked_done_at: "2026-07-13T23:30:00.000Z",
        },
      ],
      testers: [
        {
          email: "a@example.com",
          name: "A",
          betaRequestId: "r1",
          testWindows: [{ weekday: 1, hour: 19 }],
          programEndsAt: null,
          discontinuedAt: null,
        },
        {
          email: "b@example.com",
          name: "B",
          betaRequestId: "r2",
          testWindows: [{ weekday: 1, hour: 19 }],
          programEndsAt: null,
          discontinuedAt: null,
        },
      ],
    });
    // Jul 13 2026 is a Monday
    const hour19 = sessions.filter((s) => s.hour === 19);
    expect(hour19.length).toBeGreaterThanOrEqual(2);
    expect(hour19.some((s) => s.email === "a@example.com" && s.done)).toBe(true);
    expect(hour19.some((s) => s.email === "b@example.com" && !s.done)).toBe(true);
  });
});
