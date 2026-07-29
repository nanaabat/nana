import {
  sendMeetingDayReminderEmail,
  sendMeetingLeadingReminderEmail,
  sendMeetingPreReminderEmail,
} from "@/lib/email/send-meeting-day-reminder";
import { sendIssueReportPromptEmail } from "@/lib/email/send-issue-care";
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
import { notifyTesterNextSessions } from "@/lib/beta/notify-next-test-sessions";
import {
  etDayMeetingBounds,
  etYesterdayDateStr,
  isPreAgreementMiss,
  resolveApplicantMeetingStage,
  sendMissedMeetingRebookForApplicant,
  sendStageAwarePostMeetingThanks,
} from "@/lib/beta/post-meeting-followup";
import { sendPretestForTesterDay } from "@/lib/beta/test-station-ops";
import { sendBetaZoomReminderSms } from "@/lib/sms/send-sms";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

/** Cron is every 5 minutes; catch ~1 hour pre-meeting Zoom nudges. */
const ONE_HOUR_MIN_MS = 50 * 60 * 1000;
const ONE_HOUR_MAX_MS = 70 * 60 * 1000;
/** Catch ~5 minute leading Zoom nudges. */
const FIVE_MIN_MIN_MS = 2 * 60 * 1000;
const FIVE_MIN_MAX_MS = 10 * 60 * 1000;
/** After the meeting ends, prompt for a testing report (0-90 min window). */
const POST_REPORT_MIN_MS = 0;
const POST_REPORT_MAX_MS = 90 * 60 * 1000;
/** Testing-station hour blocks still use a wider pre-window (~30 min). */
const TEST_STATION_PRE_MIN_MS = 20 * 60 * 1000;
const TEST_STATION_PRE_MAX_MS = 75 * 60 * 1000;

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
  fiveMinReminders: number;
  fiveMinHostReminders: number;
  fiveMinSkipped: number;
  fiveMinErrors: number;
  postMeetingReports: number;
  postMeetingSkipped: number;
  postMeetingErrors: number;
  postMeetingThanks: number;
  postMeetingThanksSkipped: number;
  postMeetingThanksErrors: number;
  missedMeetingRebooks: number;
  missedMeetingSkipped: number;
  missedMeetingErrors: number;
  nextSessionEmails: number;
  nextSessionErrors: number;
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
  five_min_reminder_sent_at?: string | null;
  post_meeting_report_sent_at?: string | null;
  post_meeting_thanks_sent_at?: string | null;
  missed_meeting_rebook_sent_at?: string | null;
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
 * ~1 hour and ~5 min pre-meeting Zoom emails (applicant + host),
 * post-meeting testing report prompts,
 * end-of-day thank-you by applicant stage,
 * missed kickoff rebook (pre-agreement, day after),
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
    fiveMinReminders: 0,
    fiveMinHostReminders: 0,
    fiveMinSkipped: 0,
    fiveMinErrors: 0,
    postMeetingReports: 0,
    postMeetingSkipped: 0,
    postMeetingErrors: 0,
    postMeetingThanks: 0,
    postMeetingThanksSkipped: 0,
    postMeetingThanksErrors: 0,
    missedMeetingRebooks: 0,
    missedMeetingSkipped: 0,
    missedMeetingErrors: 0,
    nextSessionEmails: 0,
    nextSessionErrors: 0,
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

  // --- 2) ~1 hour pre-meeting email (applicant + host; no SMS) ---
  {
    const windowStart = new Date(now.getTime() + ONE_HOUR_MIN_MS);
    const windowEnd = new Date(now.getTime() + ONE_HOUR_MAX_MS);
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
      if (msUntil < ONE_HOUR_MIN_MS || msUntil > ONE_HOUR_MAX_MS) {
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

  // --- 2b) ~5 min leading Zoom email (applicant + host) ---
  {
    const windowStart = new Date(now.getTime() + FIVE_MIN_MIN_MS);
    const windowEnd = new Date(now.getTime() + FIVE_MIN_MAX_MS);
    const { data: upcoming, error: fiveErr } = await admin
      .from("beta_intro_bookings")
      .select(
        "id, booking_kind, starts_at, ends_at, applicant_email, host_email, status, five_min_reminder_sent_at",
      )
      .eq("status", "confirmed")
      .gte("starts_at", windowStart.toISOString())
      .lte("starts_at", windowEnd.toISOString())
      .limit(100);

    if (fiveErr && !/five_min_reminder_sent_at/i.test(fiveErr.message)) {
      console.error("[meeting-reminders] five-min list", fiveErr.message);
    }

    let fiveRows = (upcoming ?? []) as BookingReminderRow[];
    if (fiveErr && /five_min_reminder_sent_at/i.test(fiveErr.message)) {
      fiveRows = [];
    }

    for (const row of fiveRows) {
      if (row.five_min_reminder_sent_at) {
        summary.fiveMinSkipped += 1;
        continue;
      }
      if (String(row.booking_kind || "") === "ops_block") {
        summary.fiveMinSkipped += 1;
        continue;
      }

      const startsAt = String(row.starts_at);
      const msUntil = new Date(startsAt).getTime() - now.getTime();
      if (msUntil < FIVE_MIN_MIN_MS || msUntil > FIVE_MIN_MAX_MS) {
        summary.fiveMinSkipped += 1;
        continue;
      }

      const applicantEmail = String(row.applicant_email || "")
        .trim()
        .toLowerCase();
      if (!applicantEmail) {
        summary.fiveMinSkipped += 1;
        continue;
      }

      const { name } = await lookupApplicantName(admin, applicantEmail);
      const kind = String(row.booking_kind || "intro");

      const sentApplicant = await sendMeetingLeadingReminderEmail({
        name,
        email: applicantEmail,
        startsAt,
        kind,
        audience: "participant",
      });

      if (!sentApplicant.ok) {
        summary.fiveMinErrors += 1;
        console.error(
          "[meeting-reminders] five-min applicant failed",
          applicantEmail,
          sentApplicant.reason,
        );
        continue;
      }
      summary.fiveMinReminders += 1;

      for (const hostEmail of hostNotifyEmails(row.host_email)) {
        if (hostEmail === applicantEmail) continue;
        const sentHost = await sendMeetingLeadingReminderEmail({
          name: null,
          email: hostEmail,
          startsAt,
          kind,
          audience: "host",
          counterpartEmail: applicantEmail,
        });
        if (sentHost.ok) summary.fiveMinHostReminders += 1;
        else {
          summary.fiveMinErrors += 1;
          console.error(
            "[meeting-reminders] five-min host failed",
            hostEmail,
            sentHost.reason,
          );
        }
      }

      const { error: markErr } = await admin
        .from("beta_intro_bookings")
        .update({ five_min_reminder_sent_at: now.toISOString() })
        .eq("id", row.id);
      if (markErr && !/five_min_reminder_sent_at/i.test(markErr.message)) {
        console.error("[meeting-reminders] mark five-min sent", markErr.message);
      }
    }
  }

  // --- 2c) Post-meeting testing report prompt ---
  {
    const windowStart = new Date(now.getTime() - POST_REPORT_MAX_MS);
    const windowEnd = new Date(now.getTime() - POST_REPORT_MIN_MS);
    const { data: ended, error: postErr } = await admin
      .from("beta_intro_bookings")
      .select(
        "id, booking_kind, starts_at, ends_at, applicant_email, host_email, status, post_meeting_report_sent_at",
      )
      .eq("status", "confirmed")
      .gte("ends_at", windowStart.toISOString())
      .lte("ends_at", windowEnd.toISOString())
      .limit(100);

    if (postErr && !/post_meeting_report_sent_at/i.test(postErr.message)) {
      console.error("[meeting-reminders] post-report list", postErr.message);
    }

    let postRows = (ended ?? []) as BookingReminderRow[];
    if (postErr && /post_meeting_report_sent_at|ends_at/i.test(postErr.message)) {
      postRows = [];
    }

    for (const row of postRows) {
      if (row.post_meeting_report_sent_at) {
        summary.postMeetingSkipped += 1;
        continue;
      }
      if (String(row.booking_kind || "") === "ops_block") {
        summary.postMeetingSkipped += 1;
        continue;
      }

      const endsAt = String(row.ends_at || row.starts_at);
      const msSinceEnd = now.getTime() - new Date(endsAt).getTime();
      if (msSinceEnd < POST_REPORT_MIN_MS || msSinceEnd > POST_REPORT_MAX_MS) {
        summary.postMeetingSkipped += 1;
        continue;
      }

      const applicantEmail = String(row.applicant_email || "")
        .trim()
        .toLowerCase();
      if (!applicantEmail || applicantEmail.endsWith("@tryesi.internal")) {
        summary.postMeetingSkipped += 1;
        continue;
      }

      const { name } = await lookupApplicantName(admin, applicantEmail);
      const { data: req } = await admin
        .from("beta_code_requests")
        .select("id")
        .eq("email", applicantEmail)
        .maybeSingle();

      const sent = await sendIssueReportPromptEmail({
        email: applicantEmail,
        name,
        stage: "manual",
        betaRequestId: (req?.id as string | null) ?? null,
        day: etParts(new Date(String(row.starts_at))).dateStr,
      });

      if (!sent.ok) {
        summary.postMeetingErrors += 1;
        console.error(
          "[meeting-reminders] post-report failed",
          applicantEmail,
          sent.reason,
        );
        continue;
      }
      summary.postMeetingReports += 1;

      const next = await notifyTesterNextSessions({
        email: applicantEmail,
        name,
      });
      if (next.ok) summary.nextSessionEmails += 1;
      else {
        summary.nextSessionErrors += 1;
        console.error(
          "[meeting-reminders] next sessions failed",
          applicantEmail,
          next.reason,
        );
      }

      const { error: markErr } = await admin
        .from("beta_intro_bookings")
        .update({ post_meeting_report_sent_at: now.toISOString() })
        .eq("id", row.id);
      if (markErr && !/post_meeting_report_sent_at/i.test(markErr.message)) {
        console.error("[meeting-reminders] mark post-report sent", markErr.message);
      }
    }
  }

  // --- 2d) End-of-day thank-you for meetings that ended today (any stage) ---
  if (parts.hour === 21) {
    const { startIso, endIso } = etDayMeetingBounds(parts.dateStr);
    const { data: todayEnded, error: thanksErr } = await admin
      .from("beta_intro_bookings")
      .select(
        "id, booking_kind, starts_at, ends_at, applicant_email, host_email, status, post_meeting_thanks_sent_at",
      )
      .eq("status", "confirmed")
      .gte("ends_at", startIso)
      .lt("ends_at", endIso)
      .limit(200);

    if (thanksErr && !/post_meeting_thanks_sent_at/i.test(thanksErr.message)) {
      console.error("[meeting-reminders] thanks list", thanksErr.message);
    }

    let thanksRows = (todayEnded ?? []) as BookingReminderRow[];
    if (thanksErr && /post_meeting_thanks_sent_at|ends_at/i.test(thanksErr.message)) {
      thanksRows = [];
    }

    for (const row of thanksRows) {
      if (row.post_meeting_thanks_sent_at) {
        summary.postMeetingThanksSkipped += 1;
        continue;
      }
      if (String(row.booking_kind || "") === "ops_block") {
        summary.postMeetingThanksSkipped += 1;
        continue;
      }

      const applicantEmail = String(row.applicant_email || "")
        .trim()
        .toLowerCase();
      if (
        !applicantEmail ||
        applicantEmail.endsWith("@tryesi.internal") ||
        applicantEmail === "unavailable@tryesi.com"
      ) {
        summary.postMeetingThanksSkipped += 1;
        continue;
      }

      const { name } = await lookupApplicantName(admin, applicantEmail);
      const sent = await sendStageAwarePostMeetingThanks({
        email: applicantEmail,
        name,
        now,
      });
      if (!sent.ok) {
        summary.postMeetingThanksErrors += 1;
        console.error(
          "[meeting-reminders] thanks failed",
          applicantEmail,
          sent.reason,
        );
        continue;
      }
      summary.postMeetingThanks += 1;

      const { error: markErr } = await admin
        .from("beta_intro_bookings")
        .update({ post_meeting_thanks_sent_at: now.toISOString() })
        .eq("id", row.id);
      if (markErr && !/post_meeting_thanks_sent_at/i.test(markErr.message)) {
        console.error("[meeting-reminders] mark thanks sent", markErr.message);
      }
    }
  }

  // --- 2e) Missed meeting rebook: yesterday's intros still pre-agreement ---
  if (parts.hour === 21) {
    const yesterday = etYesterdayDateStr(now);
    const { startIso, endIso } = etDayMeetingBounds(yesterday);
    const { data: missedRows, error: missedErr } = await admin
      .from("beta_intro_bookings")
      .select(
        "id, booking_kind, starts_at, ends_at, applicant_email, host_email, status, missed_meeting_rebook_sent_at",
      )
      .eq("status", "confirmed")
      .in("booking_kind", ["intro"])
      .gte("ends_at", startIso)
      .lt("ends_at", endIso)
      .limit(200);

    if (missedErr && !/missed_meeting_rebook_sent_at/i.test(missedErr.message)) {
      console.error("[meeting-reminders] missed list", missedErr.message);
    }

    let rows = (missedRows ?? []) as BookingReminderRow[];
    if (
      missedErr &&
      /missed_meeting_rebook_sent_at|ends_at/i.test(missedErr.message)
    ) {
      rows = [];
    }

    for (const row of rows) {
      if (row.missed_meeting_rebook_sent_at) {
        summary.missedMeetingSkipped += 1;
        continue;
      }

      const applicantEmail = String(row.applicant_email || "")
        .trim()
        .toLowerCase();
      if (!applicantEmail || applicantEmail.endsWith("@tryesi.internal")) {
        summary.missedMeetingSkipped += 1;
        continue;
      }

      const stage = await resolveApplicantMeetingStage(applicantEmail);
      if (!isPreAgreementMiss(stage)) {
        summary.missedMeetingSkipped += 1;
        // Mark so we do not re-evaluate forever after they progress.
        await admin
          .from("beta_intro_bookings")
          .update({ missed_meeting_rebook_sent_at: now.toISOString() })
          .eq("id", row.id);
        continue;
      }

      const sent = await sendMissedMeetingRebookForApplicant({
        email: applicantEmail,
        name: stage.name,
        now,
      });
      if (!sent.ok) {
        summary.missedMeetingErrors += 1;
        console.error(
          "[meeting-reminders] missed rebook failed",
          applicantEmail,
          sent.reason,
        );
        continue;
      }
      summary.missedMeetingRebooks += 1;

      const { error: markErr } = await admin
        .from("beta_intro_bookings")
        .update({ missed_meeting_rebook_sent_at: now.toISOString() })
        .eq("id", row.id);
      if (markErr && !/missed_meeting_rebook_sent_at/i.test(markErr.message)) {
        console.error("[meeting-reminders] mark missed rebook", markErr.message);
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
        if (msUntil < TEST_STATION_PRE_MIN_MS || msUntil > TEST_STATION_PRE_MAX_MS) {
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
