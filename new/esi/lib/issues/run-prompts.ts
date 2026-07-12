import {
  hasCheckinForWeek,
  hasReportInEtWeek,
  hasReportOnEtDay,
  listEligiblePromptTesters,
} from "@/lib/issues/eligibility";
import { etParts, etWeekStart } from "@/lib/issues/et-time";
import { issuePromptsEnabled } from "@/lib/issues/form-token";
import {
  claimPromptSend,
  markPromptSendResult,
} from "@/lib/db/program-issues";
import {
  sendIssueReportPromptEmail,
  sendWeeklyCheckinEmail,
} from "@/lib/email/send-issue-care";
import type { TestWindow } from "@/lib/beta/join-beta-program";

export type PromptRunSummary = {
  enabled: boolean;
  etDate: string;
  weekday: number;
  hour: number;
  morning: number;
  during: number;
  eod: number;
  weekly: number;
  skipped: number;
  errors: number;
};

async function sendStage(input: {
  email: string;
  name: string | null;
  betaRequestId: string;
  stage: "morning" | "during" | "eod";
  day: string;
  windowKey: string;
  windows: TestWindow[];
}): Promise<"sent" | "skipped" | "error"> {
  const claim = await claimPromptSend({
    email: input.email,
    etDate: input.day,
    stage: input.stage,
    windowKey: input.windowKey,
    betaRequestId: input.betaRequestId,
  });
  if (claim === "exists") return "skipped";
  if (claim === "error") return "error";

  const result = await sendIssueReportPromptEmail({
    email: input.email,
    name: input.name,
    stage: input.stage,
    betaRequestId: input.betaRequestId,
    day: input.day,
    windows: input.windows,
  });
  await markPromptSendResult({
    email: input.email,
    etDate: input.day,
    stage: input.stage,
    windowKey: input.windowKey,
    status: result.ok ? "sent" : "failed",
    resendId: result.ok ? result.id : null,
  });
  return result.ok ? "sent" : "error";
}

/** Run morning / during / EOD prompts for the current ET time. */
export async function runIssuePromptCron(now = new Date()): Promise<PromptRunSummary> {
  const parts = etParts(now);
  const summary: PromptRunSummary = {
    enabled: issuePromptsEnabled(),
    etDate: parts.dateStr,
    weekday: parts.weekday,
    hour: parts.hour,
    morning: 0,
    during: 0,
    eod: 0,
    weekly: 0,
    skipped: 0,
    errors: 0,
  };

  if (!summary.enabled) return summary;

  const testers = await listEligiblePromptTesters(now);
  const isWeekday = parts.weekday >= 1 && parts.weekday <= 5;
  const morningWindow = parts.hour === 8;
  const eodWindow = parts.hour === 21;
  const weeklyWindow =
    parts.weekday === 5 && parts.hour === 18; // Friday 6 PM ET

  for (const t of testers) {
    const todayWindows = t.testWindows.filter((w) => w.weekday === parts.weekday);

    if (isWeekday && morningWindow && todayWindows.length) {
      const reported = await hasReportOnEtDay(t.email, parts.dateStr);
      if (reported) {
        summary.skipped += 1;
      } else {
        const r = await sendStage({
          email: t.email,
          name: t.name,
          betaRequestId: t.betaRequestId,
          stage: "morning",
          day: parts.dateStr,
          windowKey: "",
          windows: todayWindows,
        });
        if (r === "sent") summary.morning += 1;
        else if (r === "skipped") summary.skipped += 1;
        else summary.errors += 1;
      }
    }

    if (isWeekday && todayWindows.length) {
      const duringNow = todayWindows.filter((w) => w.hour === parts.hour);
      if (duringNow.length) {
        const reported = await hasReportOnEtDay(t.email, parts.dateStr);
        if (reported) {
          summary.skipped += 1;
        } else {
          for (const w of duringNow) {
            const r = await sendStage({
              email: t.email,
              name: t.name,
              betaRequestId: t.betaRequestId,
              stage: "during",
              day: parts.dateStr,
              windowKey: `${w.weekday}-${w.hour}`,
              windows: [w],
            });
            if (r === "sent") summary.during += 1;
            else if (r === "skipped") summary.skipped += 1;
            else summary.errors += 1;
          }
        }
      }
    }

    if (isWeekday && eodWindow && todayWindows.length) {
      const reported = await hasReportOnEtDay(t.email, parts.dateStr);
      if (reported) {
        summary.skipped += 1;
      } else {
        const r = await sendStage({
          email: t.email,
          name: t.name,
          betaRequestId: t.betaRequestId,
          stage: "eod",
          day: parts.dateStr,
          windowKey: "",
          windows: todayWindows,
        });
        if (r === "sent") summary.eod += 1;
        else if (r === "skipped") summary.skipped += 1;
        else summary.errors += 1;
      }
    }

    if (weeklyWindow) {
      const weekStart = etWeekStart(now);
      const hadReport = await hasReportInEtWeek(t.email, weekStart);
      const hadCheckin = await hasCheckinForWeek(t.email, weekStart);
      if (hadReport || hadCheckin || t.testWindows.length === 0) {
        summary.skipped += 1;
        continue;
      }
      const claim = await claimPromptSend({
        email: t.email,
        etDate: weekStart,
        stage: "weekly",
        windowKey: "",
        betaRequestId: t.betaRequestId,
      });
      if (claim === "exists") {
        summary.skipped += 1;
        continue;
      }
      if (claim === "error") {
        summary.errors += 1;
        continue;
      }
      const result = await sendWeeklyCheckinEmail({
        email: t.email,
        name: t.name,
        betaRequestId: t.betaRequestId,
        weekStart,
      });
      await markPromptSendResult({
        email: t.email,
        etDate: weekStart,
        stage: "weekly",
        status: result.ok ? "sent" : "failed",
        resendId: result.ok ? result.id : null,
      });
      if (result.ok) summary.weekly += 1;
      else summary.errors += 1;
    }
  }

  return summary;
}
