import { etParts } from "@/lib/issues/et-time";

export type TestStationSessionStatus =
  | "waiting"
  | "pretest_due"
  | "pretest_sent"
  | "about_to_start"
  | "in_progress"
  | "awaiting_done"
  | "done"
  | "missed_send";

export const TEST_STATION_STATUS_LABELS: Record<TestStationSessionStatus, string> = {
  waiting: "Waiting",
  pretest_due: "Pretest due",
  pretest_sent: "Pretest sent",
  about_to_start: "About to start",
  in_progress: "In progress",
  awaiting_done: "Awaiting mark done",
  done: "Done",
  missed_send: "Missed send",
};

/** CSS class suffix for calendar dots/events (is-ts-*). */
export function testStationStatusClass(
  status: TestStationSessionStatus | string | null | undefined,
): string {
  if (!status) return "is-test-station";
  if (status === "done") return "is-ts-done";
  if (status === "missed_send") return "is-ts-missed";
  if (status === "awaiting_done") return "is-ts-awaiting";
  if (status === "in_progress") return "is-ts-live";
  if (status === "about_to_start") return "is-ts-soon";
  if (status === "pretest_due") return "is-ts-due";
  if (status === "pretest_sent") return "is-ts-sent";
  return "is-ts-waiting";
}

/**
 * Derive ops status for one testing-station hour block.
 * Pretest cron fires from 7 AM ET; overdue from 8 AM ET on the session day.
 */
export function deriveTestStationSessionStatus(input: {
  startsAt: string | Date;
  endsAt: string | Date;
  preTestSentAt?: string | null;
  markedDoneAt?: string | null;
  now?: Date;
}): TestStationSessionStatus {
  const now = input.now ?? new Date();
  const starts = new Date(input.startsAt);
  const ends = new Date(input.endsAt);
  const startMs = starts.getTime();
  const endMs = ends.getTime();
  const nowMs = now.getTime();

  if (input.markedDoneAt) return "done";

  const startParts = etParts(starts);
  const nowParts = etParts(now);
  const isSessionDay = nowParts.dateStr === startParts.dateStr;
  const pretestSent = Boolean(input.preTestSentAt);

  if (nowMs >= endMs) {
    if (!pretestSent && isSessionDay) return "missed_send";
    return "awaiting_done";
  }

  if (nowMs >= startMs && nowMs < endMs) {
    return "in_progress";
  }

  const msUntilStart = startMs - nowMs;
  if (msUntilStart > 0 && msUntilStart <= 60 * 60 * 1000) {
    return "about_to_start";
  }

  if (isSessionDay) {
    if (!pretestSent && nowParts.hour >= 8) return "missed_send";
    if (!pretestSent) return "pretest_due";
    return "pretest_sent";
  }

  // Future day (or past day without done — handled above via endMs)
  if (nowMs < startMs) {
    if (
      startParts.dateStr === nowParts.dateStr ||
      (startMs - nowMs < 36 * 60 * 60 * 1000 && !pretestSent)
    ) {
      // Tomorrow morning window: still waiting until session day pretest window
      return pretestSent ? "pretest_sent" : "waiting";
    }
    return pretestSent ? "pretest_sent" : "waiting";
  }

  return pretestSent ? "pretest_sent" : "waiting";
}

export type TestStationChecklistItem = {
  id: "pretest" | "about_to_start" | "mark_done";
  label: string;
  done: boolean;
  overdue: boolean;
  action: "send_pretest" | "mark_done" | null;
};

export function buildTestStationChecklist(input: {
  status: TestStationSessionStatus;
  preTestSentAt?: string | null;
  markedDoneAt?: string | null;
}): TestStationChecklistItem[] {
  const pretestDone = Boolean(input.preTestSentAt);
  const done = Boolean(input.markedDoneAt);
  const pretestOverdue =
    input.status === "missed_send" ||
    (input.status === "awaiting_done" && !pretestDone) ||
    input.status === "pretest_due";

  return [
    {
      id: "pretest",
      label: pretestDone
        ? "Pretest pack sent"
        : pretestOverdue
          ? "Send pretest pack (overdue)"
          : "Send pretest pack",
      done: pretestDone,
      overdue: pretestOverdue && !pretestDone,
      action: pretestDone ? null : "send_pretest",
    },
    {
      id: "about_to_start",
      label:
        input.status === "about_to_start" || input.status === "in_progress"
          ? "Session window open / about to start"
          : "About to start (within 1h)",
      done:
        input.status === "about_to_start" ||
        input.status === "in_progress" ||
        input.status === "awaiting_done" ||
        input.status === "done",
      overdue: false,
      action: null,
    },
    {
      id: "mark_done",
      label: done
        ? "Marked done"
        : input.status === "awaiting_done"
          ? "Mark done (tester or admin)"
          : "Mark done after block",
      done,
      overdue: input.status === "awaiting_done" && !done,
      action: done ? null : "mark_done",
    },
  ];
}
