import {
  sendMeetingDayReminderEmail,
  sendMeetingPreReminderEmail,
} from "@/lib/email/send-meeting-day-reminder";
import { sendTestStationAboutToStartEmail } from "@/lib/email/send-test-station-about-to-start";
import { sendTestStationPreTestEmail } from "@/lib/email/send-test-station-pretest";
import { etDayBoundsIso, etParts } from "@/lib/issues/et-time";
import { isResendConfigured } from "@/lib/email/resend";
import { parseAdminEmails } from "@/lib/billing/admin";
import {
  etInstantForHour,
  listActiveTestersForStation,
  listTestStationMarks,
  markAboutToStartSent,
} from "@/lib/beta/test-station";
import { sendPretestForTesterDay } from "@/lib/beta/test-station-ops";
import { sendBetaZoomReminderSms } from "@/lib/sms/send-sms";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

/** Vercel cron is hourly; catch meetings / test blocks near T-30. */
const PRE_REMINDER_MIN_MS = 20 * 60 * 1000;
const PRE_REMINDER_MAX_MS = 75 * 60 * 1000;

export type MeetingReminderRunSummary = {
  etDate: string;
  hour: number;
  meetingReminders: number;
  meetingHostReminders: number;
  meetingSkipped: number;
  meetingErrors: number;
  preMeetingReminders: number;
  preMeetingHostReminders: number;
  preMeetingSkipped: number;
  preMeetingErrors: number;
  pretestSent: number;
  pretestSkipped: number;
  pretestErrors: number;
  testAboutToStartSent: number;
  testAboutToStartSkipped: number;
  testAboutToStartErrors: number;
  emailConfigured: boolean;
};

type BookingReminderRow = {
  id: string;
  booking_kind: string | null;
  starts_at: string;
  ends_at: string | null;
  applicant_email: string | null;
  host_email: string | null;
  status: string;
  day_of_reminder_sent_at?: string | null;
  pre_meeting_reminder_sent_at?: string | null;
};

async function lookupApplicantName(
  admin: NonNullable<ReturnType<typeof createSupabaseServiceRoleClient>>,
  email: string,
): Promise<{ name: string | null; phone: string | null }> {
  const { data: req } = await admin
    .from("beta_code_requests")
    .select("name, phone")
    .eq("email", email)
    .maybeSingle();
  return {
    name: (req?.name as string | null) ?? null,
    phone: (req?.phone as string | null) ?? null,
  };
}

function uniqueEmails(...emails: Array<string | null | undefined>): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of emails) {
    const e = String(raw || "")
      .trim()
      .toLowerCase();
    if (!e || seen.has(e)) continue;
    seen.add(e);
    out.push(e);
  }
  return out;
}

function hostNotifyEmails(hostEmail: string | null | undefined): string[] {
  const hosts = uniqueEmails(hostEmail);
  if (hosts.length) return hosts;
  // Fallback so ops still get a copy when booking host is blank.
  return parseAdminEmails();
}

/**
 * Day-of Zoom reminders for confirmed meetings (applicant + host),
 * ~30-min pre-meeting Zoom emails (applicant + host),
 * testing-station morning packs from 7 AM ET,
 * and ~30-min testing-window Zoom nudges.
 */
export async function runMeetingReminderCron(
  now = new Date(),
): Promise<MeetingReminderRunSummary> {
  const parts = etParts(now);
  const summary: MeetingReminderRunSummary = {
    etDate: parts.dateStr,
    hour: parts.hour,
    meetingReminders: 0,
    meetingHostReminders: 0,
    meetingSkipped: 0,
    meetingErrors: 0,
    preMeetingReminders: 0,
    preMeetingHostReminders: 0,
    preMeetingSkipped: 0,
    preMeetingErrors: 0,
    pretestSent: 0,
    pretestSkipped: 0,
    pretestErrors: 0,
    testAboutToStartSent: 0,
    testAboutToStartSkipped: 0,
    testAboutToStartErrors: 0,
    emailConfigured: isResendConfigured(),
  };

  if (!summary.emailConfigured) {
    console.error("[meeting-reminders] Resend not configured; skipping");
    return summary;
  }

  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    console.error("[meeting-reminders] service role client missing; skipping");
    return summary;
  }

  // --- 1) Day-of reminders for booked meetings (from 7 AM ET until start) ---
  if (parts.hour >= 7) {
    const bounds = etDayBoundsIso(parts.dateStr);
    const dayEnd = new Date(
      new Date(bounds.end).getTime() + 12 * 60 * 60 * 1000,
    );
    const { data: bookings, error } = await admin
      .from("beta_intro_bookings")
      .select(
        "id, booking_kind, starts_at, ends_at, applicant_email, host_email, status, day_of_reminder_sent_at",
      )
      .eq("status", "confirmed")
      .gte("starts_at", bounds.start)
      .lte("starts_at", dayEnd.toISOString())
      .limit(300);

    if (error && !/day_of_reminder_sent_at/i.test(error.message)) {
      console.error("[meeting-reminders] list", error.message);
    }

    let rows = (bookings ?? []) as BookingReminderRow[];
    if (error && /day_of_reminder_sent_at/i.test(error.message)) {
      const fallback = await admin
        .from("beta_intro_bookings")
        .select(
          "id, booking_kind, starts_at, ends_at, applicant_email, host_email, status",
        )
        .eq("status", "confirmed")
        .gte("starts_at", bounds.start)
        .lte("starts_at", dayEnd.toISOString())
        .limit(300);
      rows = ((fallback.data ?? []) as BookingReminderRow[]).map((r) => ({
        ...r,
        day_of_reminder_sent_at: null,
      }));
    }

    for (const row of rows) {
      const startsAt = String(row.starts_at);
      const startParts = etParts(new Date(startsAt));
      if (startParts.dateStr !== parts.dateStr) {
        summary.meetingSkipped += 1;
        continue;
      }
      if (row.day_of_reminder_sent_at) {
        summary.meetingSkipped += 1;
        continue;
      }
      if (String(row.booking_kind || "") === "ops_block") {
        summary.meetingSkipped += 1;
        continue;
      }
      if (new Date(String(row.ends_at || startsAt)).getTime() < now.getTime()) {
        summary.meetingSkipped += 1;
        continue;
      }

      const applicantEmail = String(row.applicant_email || "")
        .trim()
        .toLowerCase();
      if (!applicantEmail) {
        summary.meetingSkipped += 1;
        continue;
      }

      const { name, phone } = await lookupApplicantName(admin, applicantEmail);
      const kind = String(row.booking_kind || "intro");

      const sentApplicant = await sendMeetingDayReminderEmail({
        name,
        email: applicantEmail,
        startsAt,
        kind,
        audience: "participant",
      });

      if (!sentApplicant.ok) {
        summary.meetingErrors += 1;
        console.error(
          "[meeting-reminders] day-of applicant failed",
          applicantEmail,
          sentApplicant.reason,
        );
        continue;
      }
      summary.meetingReminders += 1;

      for (const hostEmail of hostNotifyEmails(row.host_email)) {
        if (hostEmail === applicantEmail) continue;
        const sentHost = await sendMeetingDayReminderEmail({
          name: null,
          email: hostEmail,
          startsAt,
          kind,
          audience: "host",
          counterpartEmail: applicantEmail,
        });
        if (sentHost.ok) summary.meetingHostReminders += 1;
        else {
          summary.meetingErrors += 1;
          console.error(
            "[meeting-reminders] day-of host failed",
            hostEmail,
            sentHost.reason,
          );
        }
      }

      if (phone) {
        const kickoffLabel = new Date(startsAt).toLocaleString("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
          timeZone: "America/New_York",
        });
        await sendBetaZoomReminderSms({ to: phone, kickoffLabel }).catch(
          () => null,
        );
      }

      const { error: markErr } = await admin
        .from("beta_intro_bookings")
        .update({ day_of_reminder_sent_at: now.toISOString() })
        .eq("id", row.id);
      if (markErr && !/day_of_reminder_sent_at/i.test(markErr.message)) {
        console.error("[meeting-reminders] mark sent", markErr.message);
      }
    }
  }

  // --- 2) ~30 min pre-meeting email (applicant + host; no SMS) ---
  {
    const windowStart = new Date(now.getTime() + PRE_REMINDER_MIN_MS);
    const windowEnd = new Date(now.getTime() + PRE_REMINDER_MAX_MS);
    const { data: upcoming, error: preErr } = await admin
      .from("beta_intro_bookings")
      .select(
        "id, booking_kind, starts_at, ends_at, applicant_email, host_email, status, pre_meeting_reminder_sent_at",
      )
      .eq("status", "confirmed")
      .gte("starts_at", windowStart.toISOString())
      .lte("starts_at", windowEnd.toISOString())
      .limit(100);

    if (preErr && !/pre_meeting_reminder_sent_at/i.test(preErr.message)) {
      console.error("[meeting-reminders] pre list", preErr.message);
    }

    let preRows = (upcoming ?? []) as BookingReminderRow[];
    if (preErr && /pre_meeting_reminder_sent_at/i.test(preErr.message)) {
      preRows = [];
    }

    for (const row of preRows) {
      if (row.pre_meeting_reminder_sent_at) {
        summary.preMeetingSkipped += 1;
        continue;
      }
      if (String(row.booking_kind || "") === "ops_block") {
        summary.preMeetingSkipped += 1;
        continue;
      }

      const startsAt = String(row.starts_at);
      const msUntil = new Date(startsAt).getTime() - now.getTime();
      if (msUntil < PRE_REMINDER_MIN_MS || msUntil > PRE_REMINDER_MAX_MS) {
        summary.preMeetingSkipped += 1;
        continue;
      }

      const applicantEmail = String(row.applicant_email || "")
        .trim()
        .toLowerCase();
      if (!applicantEmail) {
        summary.preMeetingSkipped += 1;
        continue;
      }

      const { name } = await lookupApplicantName(admin, applicantEmail);
      const kind = String(row.booking_kind || "intro");

      const sentApplicant = await sendMeetingPreReminderEmail({
        name,
        email: applicantEmail,
        startsAt,
        kind,
        audience: "participant",
      });

      if (!sentApplicant.ok) {
        summary.preMeetingErrors += 1;
        console.error(
          "[meeting-reminders] pre applicant failed",
          applicantEmail,
          sentApplicant.reason,
        );
        continue;
      }
      summary.preMeetingReminders += 1;

      for (const hostEmail of hostNotifyEmails(row.host_email)) {
        if (hostEmail === applicantEmail) continue;
        const sentHost = await sendMeetingPreReminderEmail({
          name: null,
          email: hostEmail,
          startsAt,
          kind,
          audience: "host",
          counterpartEmail: applicantEmail,
        });
        if (sentHost.ok) summary.preMeetingHostReminders += 1;
        else {
          summary.preMeetingErrors += 1;
          console.error(
            "[meeting-reminders] pre host failed",
            hostEmail,
            sentHost.reason,
          );
        }
      }

      const { error: markErr } = await admin
        .from("beta_intro_bookings")
        .update({ pre_meeting_reminder_sent_at: now.toISOString() })
        .eq("id", row.id);
      if (markErr && !/pre_meeting_reminder_sent_at/i.test(markErr.message)) {
        console.error("[meeting-reminders] mark pre sent", markErr.message);
      }
    }
  }

  // --- 3) Pre-test packs from 7 AM ET for today's testing-station hours ---
  if (parts.hour >= 7 && parts.weekday >= 1 && parts.weekday <= 7) {
    const testers = await listActiveTestersForStation();
    const marks = await listTestStationMarks({
      fromDate: parts.dateStr,
      toDate: parts.dateStr,
    });
    const preSent = new Set(
      marks
        .filter((m) => m.pre_test_sent_at)
        .map((m) => `${m.email}|${m.et_date}`),
    );

    for (const t of testers) {
      const todayWindows = t.testWindows.filter(
        (w) => w.weekday === parts.weekday,
      );
      if (!todayWindows.length) continue;
      const key = `${t.email}|${parts.dateStr}`;
      if (preSent.has(key)) {
        summary.pretestSkipped += 1;
        continue;
      }

      const result = await sendPretestForTesterDay({
        name: t.name,
        email: t.email,
        etDate: parts.dateStr,
        windows: todayWindows,
        betaRequestId: t.betaRequestId,
        alreadySent: preSent.has(key),
        skipIfAlreadySent: true,
      });
      if (!result.ok) {
        summary.pretestErrors += 1;
        continue;
      }
      if (result.skipped) {
        summary.pretestSkipped += 1;
        continue;
      }
      summary.pretestSent += 1;
      preSent.add(key);

      // Host/ops copy of the morning testing reminder (Zoom + hours).
      for (const hostEmail of hostNotifyEmails(null)) {
        if (hostEmail === t.email.trim().toLowerCase()) continue;
        await sendTestStationPreTestEmail({
          name: null,
          email: hostEmail,
          etDate: parts.dateStr,
          windows: todayWindows,
          betaRequestId: t.betaRequestId,
          audience: "host",
          testerEmail: t.email,
        }).catch(() => null);
      }
    }
  }

  // --- 4) ~30 min before each testing-station hour block ---
  {
    const testers = await listActiveTestersForStation();
    const marks = await listTestStationMarks({
      fromDate: parts.dateStr,
      toDate: parts.dateStr,
    });
    const soonSent = new Set(
      marks
        .filter((m) => m.about_to_start_sent_at)
        .map((m) => `${m.email}|${m.et_date}|${m.hour}`),
    );

    for (const t of testers) {
      const todayWindows = t.testWindows.filter(
        (w) => w.weekday === parts.weekday,
      );
      for (const window of todayWindows) {
        const startsAt = etInstantForHour(parts.dateStr, window.hour);
        const msUntil = startsAt.getTime() - now.getTime();
        if (msUntil < PRE_REMINDER_MIN_MS || msUntil > PRE_REMINDER_MAX_MS) {
          continue;
        }
        const key = `${t.email}|${parts.dateStr}|${window.hour}`;
        if (soonSent.has(key)) {
          summary.testAboutToStartSkipped += 1;
          continue;
        }

        const sent = await sendTestStationAboutToStartEmail({
          name: t.name,
          email: t.email,
          window,
          audience: "tester",
        });
        if (!sent.ok) {
          summary.testAboutToStartErrors += 1;
          console.error(
            "[meeting-reminders] test about-to-start failed",
            t.email,
            sent.reason,
          );
          continue;
        }

        for (const hostEmail of hostNotifyEmails(null)) {
          if (hostEmail === t.email.trim().toLowerCase()) continue;
          await sendTestStationAboutToStartEmail({
            name: null,
            email: hostEmail,
            window,
            audience: "host",
          }).catch(() => null);
        }

        await markAboutToStartSent({
          email: t.email,
          etDate: parts.dateStr,
          hour: window.hour,
          betaRequestId: t.betaRequestId,
        });
        soonSent.add(key);
        summary.testAboutToStartSent += 1;
      }
    }
  }

  return summary;
}
