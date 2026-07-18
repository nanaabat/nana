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
 * ~30 minutes before start. Same Zoom details as the day-of reminder.
 * Cron is hourly, so the send lands in a ~20-75 min window before start.
 */
export async function sendMeetingPreReminderEmail(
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
      ? `Host: starting soon · ${kindLabel} · ${when} ET`
      : `Starting soon: ${kindLabel} · ${when} ET`;
  const lead =
    audience === "host"
      ? `Your ${kindLabel}${withWho} starts in about 30 minutes.`
      : `Your ${kindLabel} starts in about 30 minutes.`;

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
      audience === "host" ? "Esi · Host starting soon" : "Esi · Starting soon",
    title: "Your meeting starts soon",
    bodyHtml,
  });

  return sendResendEmail({
    to: [input.email],
    subject,
    text,
    html,
  });
}
