import { env } from "@/config/env";
import { ESI_BETA_ZOOM } from "@/lib/beta/esi-zoom";
import { bookingKindLabel } from "@/lib/beta/host-prep-templates";
import { firstNameForGreeting } from "@/lib/email/greeting-name";
import {
  emailCta,
  escHtml,
  renderEsiEmail,
  withEmailSocialText,
} from "@/lib/email/layout";
import { sendResendEmail } from "@/lib/email/resend";

function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: env.ESI_BETA_SCHEDULER_TIMEZONE?.trim() || "America/New_York",
  });
}

export type MeetingReminderAudience = "participant" | "host";

type MeetingReminderMailInput = {
  name: string | null;
  email: string;
  startsAt: string;
  kind: string;
  audience?: MeetingReminderAudience;
  /** Other party's email (shown to hosts). */
  counterpartEmail?: string | null;
};

/** Day-of reminder for any calendar booking (intro, sales, careers, office, …). */
export async function sendMeetingDayReminderEmail(
  input: MeetingReminderMailInput,
): Promise<{ ok: true; id: string } | { ok: false; reason: string }> {
  const audience = input.audience ?? "participant";
  const firstName = firstNameForGreeting(input.name, input.email);
  const when = formatWhen(input.startsAt);
  const kindLabel = bookingKindLabel(input.kind);
  const z = ESI_BETA_ZOOM;
  const withWho =
    audience === "host" && input.counterpartEmail
      ? ` with ${input.counterpartEmail}`
      : "";

  const subject =
    audience === "host"
      ? `Host reminder today: ${kindLabel} · ${when} ET`
      : `Reminder today: ${kindLabel} · ${when} ET`;
  const lead =
    audience === "host"
      ? `Reminder: you have a ${kindLabel} today${withWho}.`
      : `Reminder: your ${kindLabel} is today.`;

  const text = withEmailSocialText(`Hi ${firstName},

${lead}

When: ${when} ET
Zoom: ${z.joinUrl}
Meeting ID: ${z.meetingIdDisplay}

See you soon,
Esi`);

  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(firstName)},</p>
  <p style="margin:0 0 16px;">${escHtml(lead)}</p>
  <p style="margin:0 0 16px;"><strong>When:</strong> ${escHtml(when)} ET</p>
  <p style="margin:0 0 16px;">${emailCta(z.joinUrl, "Join Zoom")}</p>
  <p style="margin:0 0 16px;"><strong>Meeting ID:</strong> ${escHtml(z.meetingIdDisplay)}</p>
  `;

  const html = renderEsiEmail({
    eyebrow:
      audience === "host" ? "Esi · Host day-of reminder" : "Esi · Day-of reminder",
    title: audience === "host" ? "Your hosted meeting is today" : "Your meeting is today",
    bodyHtml,
  });

  return sendResendEmail({
    to: [input.email],
    subject,
    text,
    html,
  });
}

/**
 * ~1 hour before start. Same Zoom details as the day-of reminder.
 * Cron runs every 5 minutes; send lands in a ~50-70 min window before start.
 */
export async function sendMeetingPreReminderEmail(
  input: MeetingReminderMailInput,
): Promise<{ ok: true; id: string } | { ok: false; reason: string }> {
  return sendTimedMeetingReminderEmail(input, {
    minutesLabel: "about an hour",
    subjectPrefix: "One hour",
    hostSubjectPrefix: "Host: one hour",
    eyebrow: "Esi · One hour",
    hostEyebrow: "Esi · Host one hour",
    title: "Your meeting is in one hour",
  });
}

/**
 * ~5 minutes before start. Same Zoom details as the day-of reminder.
 * Cron runs every 5 minutes; send lands in a ~2-10 min window before start.
 */
export async function sendMeetingLeadingReminderEmail(
  input: MeetingReminderMailInput,
): Promise<{ ok: true; id: string } | { ok: false; reason: string }> {
  return sendTimedMeetingReminderEmail(input, {
    minutesLabel: "about 5 minutes",
    subjectPrefix: "Starting now",
    hostSubjectPrefix: "Host: starting now",
    eyebrow: "Esi · Starting now",
    hostEyebrow: "Esi · Host starting now",
    title: "Your meeting starts in 5 minutes",
  });
}

async function sendTimedMeetingReminderEmail(
  input: MeetingReminderMailInput,
  copy: {
    minutesLabel: string;
    subjectPrefix: string;
    hostSubjectPrefix: string;
    eyebrow: string;
    hostEyebrow: string;
    title: string;
  },
): Promise<{ ok: true; id: string } | { ok: false; reason: string }> {
  const audience = input.audience ?? "participant";
  const firstName = firstNameForGreeting(input.name, input.email);
  const when = formatWhen(input.startsAt);
  const kindLabel = bookingKindLabel(input.kind);
  const z = ESI_BETA_ZOOM;
  const withWho =
    audience === "host" && input.counterpartEmail
      ? ` with ${input.counterpartEmail}`
      : "";

  const subject =
    audience === "host"
      ? `${copy.hostSubjectPrefix} · ${kindLabel} · ${when} ET`
      : `${copy.subjectPrefix}: ${kindLabel} · ${when} ET`;
  const lead =
    audience === "host"
      ? `Your ${kindLabel}${withWho} starts in ${copy.minutesLabel}.`
      : `Your ${kindLabel} starts in ${copy.minutesLabel}.`;

  const text = withEmailSocialText(`Hi ${firstName},

${lead}

When: ${when} ET
Zoom: ${z.joinUrl}
Meeting ID: ${z.meetingIdDisplay}

See you soon,
Esi`);

  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(firstName)},</p>
  <p style="margin:0 0 16px;">${escHtml(lead)}</p>
  <p style="margin:0 0 16px;"><strong>When:</strong> ${escHtml(when)} ET</p>
  <p style="margin:0 0 16px;">${emailCta(z.joinUrl, "Join Zoom")}</p>
  <p style="margin:0 0 16px;"><strong>Meeting ID:</strong> ${escHtml(z.meetingIdDisplay)}</p>
  `;

  const html = renderEsiEmail({
    eyebrow: audience === "host" ? copy.hostEyebrow : copy.eyebrow,
    title: copy.title,
    bodyHtml,
  });

  return sendResendEmail({
    to: [input.email],
    subject,
    text,
    html,
  });
}
