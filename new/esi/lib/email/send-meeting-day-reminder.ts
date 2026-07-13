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

/** Day-of reminder for any calendar booking (intro, sales, careers, office, …). */
export async function sendMeetingDayReminderEmail(input: {
  name: string | null;
  email: string;
  startsAt: string;
  kind: string;
}): Promise<{ ok: true; id: string } | { ok: false; reason: string }> {
  const firstName = firstNameForGreeting(input.name, input.email);
  const when = formatWhen(input.startsAt);
  const kindLabel = bookingKindLabel(input.kind);
  const z = ESI_BETA_ZOOM;

  const subject = `Reminder today: ${kindLabel} · ${when} ET`;
  const text = withEmailSocialText(`Hi ${firstName},

Reminder: your ${kindLabel} is today.

When: ${when} ET
Zoom: ${z.joinUrl}
Meeting ID: ${z.meetingIdDisplay}

See you soon,
Esi`);

  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(firstName)},</p>
  <p style="margin:0 0 16px;">Reminder: your <strong>${escHtml(kindLabel)}</strong> is today.</p>
  <p style="margin:0 0 16px;"><strong>When:</strong> ${escHtml(when)} ET</p>
  <p style="margin:0 0 16px;">${emailCta(z.joinUrl, "Join Zoom")}</p>
  <p style="margin:0 0 16px;"><strong>Meeting ID:</strong> ${escHtml(z.meetingIdDisplay)}</p>
  `;

  const html = renderEsiEmail({
    eyebrow: "Esi · Day-of reminder",
    title: "Your meeting is today",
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
export async function sendMeetingPreReminderEmail(input: {
  name: string | null;
  email: string;
  startsAt: string;
  kind: string;
}): Promise<{ ok: true; id: string } | { ok: false; reason: string }> {
  const firstName = firstNameForGreeting(input.name, input.email);
  const when = formatWhen(input.startsAt);
  const kindLabel = bookingKindLabel(input.kind);
  const z = ESI_BETA_ZOOM;

  const subject = `Starting soon: ${kindLabel} · ${when} ET`;
  const text = withEmailSocialText(`Hi ${firstName},

Your ${kindLabel} starts in about 30 minutes.

When: ${when} ET
Zoom: ${z.joinUrl}
Meeting ID: ${z.meetingIdDisplay}

See you soon,
Esi`);

  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(firstName)},</p>
  <p style="margin:0 0 16px;">Your <strong>${escHtml(kindLabel)}</strong> starts in about 30 minutes.</p>
  <p style="margin:0 0 16px;"><strong>When:</strong> ${escHtml(when)} ET</p>
  <p style="margin:0 0 16px;">${emailCta(z.joinUrl, "Join Zoom")}</p>
  <p style="margin:0 0 16px;"><strong>Meeting ID:</strong> ${escHtml(z.meetingIdDisplay)}</p>
  `;

  const html = renderEsiEmail({
    eyebrow: "Esi · Starting soon",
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
