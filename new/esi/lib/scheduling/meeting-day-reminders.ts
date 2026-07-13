import { sendMeetingDayReminderEmail } from "@/lib/email/send-meeting-day-reminder";
import { etParts } from "@/lib/issues/et-time";
import { isResendConfigured } from "@/lib/email/resend";
import {
  listActiveTestersForStation,
  listTestStationMarks,
} from "@/lib/beta/test-station";
import { sendPretestForTesterDay } from "@/lib/beta/test-station-ops";
import { sendBetaZoomReminderSms } from "@/lib/sms/send-sms";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

export type MeetingReminderRunSummary = {
  etDate: string;
  hour: number;
  meetingReminders: number;
  meetingSkipped: number;
  meetingErrors: number;
  pretestSent: number;
  pretestSkipped: number;
  pretestErrors: number;
  emailConfigured: boolean;
};

/**
 * Day-of Zoom reminders for all confirmed calendar meetings,
 * plus morning pre-test packs for testing-station hours.
 */
export async function runMeetingReminderCron(
  now = new Date(),
): Promise<MeetingReminderRunSummary> {
  const parts = etParts(now);
  const summary: MeetingReminderRunSummary = {
    etDate: parts.dateStr,
    hour: parts.hour,
    meetingReminders: 0,
    meetingSkipped: 0,
    meetingErrors: 0,
    pretestSent: 0,
    pretestSkipped: 0,
    pretestErrors: 0,
    emailConfigured: isResendConfigured(),
  };

  if (!summary.emailConfigured) return summary;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return summary;

  // --- 1) Day-of reminders for booked meetings (from 7 AM ET until start) ---
  if (parts.hour >= 7) {
    const dayStart = new Date(`${parts.dateStr}T00:00:00-05:00`); // EST-safe lower bound
    const dayEnd = new Date(dayStart.getTime() + 36 * 60 * 60 * 1000);
    const { data: bookings, error } = await admin
      .from("beta_intro_bookings")
      .select(
        "id, booking_kind, starts_at, ends_at, applicant_email, host_email, status, day_of_reminder_sent_at",
      )
      .eq("status", "confirmed")
      .gte("starts_at", dayStart.toISOString())
      .lte("starts_at", dayEnd.toISOString())
      .limit(300);

    if (error && !/day_of_reminder_sent_at/i.test(error.message)) {
      console.error("[meeting-reminders] list", error.message);
    }

    let rows = bookings ?? [];
    if (error && /day_of_reminder_sent_at/i.test(error.message)) {
      const fallback = await admin
        .from("beta_intro_bookings")
        .select(
          "id, booking_kind, starts_at, ends_at, applicant_email, host_email, status",
        )
        .eq("status", "confirmed")
        .gte("starts_at", dayStart.toISOString())
        .lte("starts_at", dayEnd.toISOString())
        .limit(300);
      rows = (fallback.data ?? []).map((r) => ({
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
      // Don't remind after the meeting has ended
      if (new Date(String(row.ends_at || startsAt)).getTime() < now.getTime()) {
        summary.meetingSkipped += 1;
        continue;
      }

      const email = String(row.applicant_email || "").trim().toLowerCase();
      if (!email) {
        summary.meetingSkipped += 1;
        continue;
      }

      // Prefer name from beta_code_requests when present
      let name: string | null = null;
      let phone: string | null = null;
      const { data: req } = await admin
        .from("beta_code_requests")
        .select("name, phone")
        .eq("email", email)
        .maybeSingle();
      if (req) {
        name = (req.name as string | null) ?? null;
        phone = (req.phone as string | null) ?? null;
      }

      const sent = await sendMeetingDayReminderEmail({
        name,
        email,
        startsAt,
        kind: String(row.booking_kind || "intro"),
      });

      if (!sent.ok) {
        summary.meetingErrors += 1;
        continue;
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
      summary.meetingReminders += 1;
    }
  }

  // --- 2) Pre-test packs at 8 AM ET for today's testing-station hours ---
  if (parts.hour === 8 && parts.weekday >= 1 && parts.weekday <= 7) {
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
    }
  }

  return summary;
}
