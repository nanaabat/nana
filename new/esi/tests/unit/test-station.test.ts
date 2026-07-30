import { describe, expect, it } from "vitest";
import {
  expandTestStationSessions,
  etInstantForHour,
} from "@/lib/beta/test-station";
import {
  buildTestStationChecklist,
  deriveTestStationSessionStatus,
  testStationStatusClass,
} from "@/lib/beta/test-station-status";
import { parseTestWindows } from "@/lib/beta/join-beta-program";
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
          about_to_start_sent_at: null,
          last_admin_action_at: null,
          last_admin_action: null,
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

describe("test station status", () => {
  const startsAt = "2026-07-13T23:00:00.000Z"; // 7pm ET
  const endsAt = "2026-07-14T00:00:00.000Z";

  it("returns waiting for a future day without pretest", () => {
    expect(
      deriveTestStationSessionStatus({
        startsAt,
        endsAt,
        now: new Date("2026-07-10T15:00:00.000Z"),
      }),
    ).toBe("waiting");
  });

  it("returns pretest_due on session morning before 8 ET", () => {
    // 7 AM ET on Jul 13 = 11:00 UTC (EDT); cron may send from 7 AM
    expect(
      deriveTestStationSessionStatus({
        startsAt,
        endsAt,
        now: new Date("2026-07-13T11:00:00.000Z"),
      }),
    ).toBe("pretest_due");
  });

  it("returns missed_send after 8 ET when pretest not sent", () => {
    expect(
      deriveTestStationSessionStatus({
        startsAt,
        endsAt,
        now: new Date("2026-07-13T13:00:00.000Z"),
      }),
    ).toBe("missed_send");
  });

  it("returns pretest_sent after pack goes out", () => {
    expect(
      deriveTestStationSessionStatus({
        startsAt,
        endsAt,
        preTestSentAt: "2026-07-13T12:10:00.000Z",
        now: new Date("2026-07-13T14:00:00.000Z"),
      }),
    ).toBe("pretest_sent");
  });

  it("returns about_to_start within an hour", () => {
    expect(
      deriveTestStationSessionStatus({
        startsAt,
        endsAt,
        preTestSentAt: "2026-07-13T12:10:00.000Z",
        now: new Date("2026-07-13T22:30:00.000Z"),
      }),
    ).toBe("about_to_start");
  });

  it("returns in_progress inside the block", () => {
    expect(
      deriveTestStationSessionStatus({
        startsAt,
        endsAt,
        preTestSentAt: "2026-07-13T12:10:00.000Z",
        now: new Date("2026-07-13T23:15:00.000Z"),
      }),
    ).toBe("in_progress");
  });

  it("returns awaiting_done after the block without mark", () => {
    expect(
      deriveTestStationSessionStatus({
        startsAt,
        endsAt,
        preTestSentAt: "2026-07-13T12:10:00.000Z",
        now: new Date("2026-07-14T01:00:00.000Z"),
      }),
    ).toBe("awaiting_done");
  });

  it("returns done when marked", () => {
    expect(
      deriveTestStationSessionStatus({
        startsAt,
        endsAt,
        markedDoneAt: "2026-07-14T00:05:00.000Z",
        now: new Date("2026-07-14T01:00:00.000Z"),
      }),
    ).toBe("done");
  });

  it("builds checklist actions for overdue pretest", () => {
    const items = buildTestStationChecklist({
      status: "missed_send",
      preTestSentAt: null,
      markedDoneAt: null,
    });
    expect(items.find((i) => i.id === "pretest")?.action).toBe("send_pretest");
    expect(items.find((i) => i.id === "pretest")?.overdue).toBe(true);
    expect(items.find((i) => i.id === "mark_done")?.action).toBe("mark_done");
  });

  it("maps status to CSS class", () => {
    expect(testStationStatusClass("done")).toBe("is-ts-done");
    expect(testStationStatusClass("missed_send")).toBe("is-ts-missed");
    expect(testStationStatusClass("about_to_start")).toBe("is-ts-soon");
  });
});

describe("parseTestWindows", () => {
  it("accepts Mon–Sun and custom hours, drops junk", () => {
    expect(
      parseTestWindows([
        { weekday: 1, hour: 10 },
        { weekday: 1, hour: 10 },
        { weekday: 0, hour: 10 },
        { weekday: 2, hour: 8 },
        { weekday: 3, hour: 15 },
        { weekday: 6, hour: 11 },
        { weekday: 7, hour: 22 },
        { weekday: 8, hour: 10 },
        { weekday: 1, hour: 24 },
      ]),
    ).toEqual([
      { weekday: 1, hour: 10 },
      { weekday: 2, hour: 8 },
      { weekday: 3, hour: 15 },
      { weekday: 6, hour: 11 },
      { weekday: 7, hour: 22 },
    ]);
  });
});
