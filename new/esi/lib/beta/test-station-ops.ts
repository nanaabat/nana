import { sendTestStationPreTestEmail } from "@/lib/email/send-test-station-pretest";
import { isResendConfigured } from "@/lib/email/resend";
import type { TestWindow } from "@/lib/beta/join-beta-program";
import { notifyTesterNextSessions } from "@/lib/beta/notify-next-test-sessions";
import {
  listActiveTestersForStation,
  markPreTestSent,
  markTestStationDone,
  recordTestStationAdminAction,
} from "@/lib/beta/test-station";
import { getTesterProfileByEmail } from "@/lib/db/beta-tester-profiles";

export type SendPretestResult =
  | { ok: true; skipped?: boolean; reason?: string }
  | { ok: false; reason: string };

/** Shared pretest send path for cron + admin manual send. */
export async function sendPretestForTesterDay(input: {
  email: string;
  etDate: string;
  windows: TestWindow[];
  name?: string | null;
  betaRequestId?: string | null;
  /** When true, skip if already sent; when false (admin force), still marks if send ok. */
  skipIfAlreadySent?: boolean;
  alreadySent?: boolean;
  adminAction?: boolean;
  /** Dry-run: do not call Resend; still mark sent when markOnDryRun. */
  dryRun?: boolean;
  markOnDryRun?: boolean;
}): Promise<SendPretestResult> {
  const windows = input.windows;
  if (!windows.length) {
    return { ok: false, reason: "no_windows" };
  }
  if (input.skipIfAlreadySent !== false && input.alreadySent) {
    return { ok: true, skipped: true, reason: "already_sent" };
  }
  if (!isResendConfigured() && !input.dryRun) {
    return { ok: false, reason: "email_not_configured" };
  }

  if (input.dryRun) {
    if (input.markOnDryRun) {
      await markPreTestSent({
        email: input.email,
        etDate: input.etDate,
        hours: windows.map((w) => w.hour),
        betaRequestId: input.betaRequestId,
        adminAction: input.adminAction ? "manual_pretest_dry" : "cron_pretest_dry",
      });
    }
    return { ok: true };
  }

  const result = await sendTestStationPreTestEmail({
    name: input.name ?? null,
    email: input.email,
    etDate: input.etDate,
    windows,
    betaRequestId: input.betaRequestId,
  });
  if (!result.ok) {
    return { ok: false, reason: result.reason };
  }

  await markPreTestSent({
    email: input.email,
    etDate: input.etDate,
    hours: windows.map((w) => w.hour),
    betaRequestId: input.betaRequestId,
    adminAction: input.adminAction ? "manual_pretest" : null,
  });
  return { ok: true };
}

export async function adminMarkTestStationDone(input: {
  email: string;
  etDate: string;
  hour?: number | null;
  betaRequestId?: string | null;
  windows?: TestWindow[];
}): Promise<{ marked: number }> {
  const result = await markTestStationDone(input);
  const hours =
    input.hour != null
      ? [input.hour]
      : (input.windows?.map((w) => w.hour) ?? []);
  if (hours.length) {
    await recordTestStationAdminAction({
      email: input.email,
      etDate: input.etDate,
      hours,
      action: "manual_mark_done",
      betaRequestId: input.betaRequestId,
    });
  }
  if (result.marked > 0) {
    const profile = await getTesterProfileByEmail(input.email);
    await notifyTesterNextSessions({
      email: input.email,
      name: profile?.name ?? null,
      windows: input.windows ?? profile?.test_windows ?? [],
    }).catch((err) => {
      console.error("[admin-mark-done] next sessions email failed", err);
    });
  }
  return result;
}

export async function resolveTesterForEmail(
  email: string,
): Promise<{
  email: string;
  name: string | null;
  betaRequestId: string | null;
  testWindows: TestWindow[];
} | null> {
  const testers = await listActiveTestersForStation();
  const found = testers.find(
    (t) => t.email === email.trim().toLowerCase(),
  );
  return found
    ? {
        email: found.email,
        name: found.name,
        betaRequestId: found.betaRequestId,
        testWindows: found.testWindows,
      }
    : null;
}
