import { env } from "@/config/env";
import { calendarMailbox, mailboxDomain, productReplyTo } from "@/lib/config/doud-domain-env";
import { ESI_BETA_ZOOM } from "@/lib/beta/esi-zoom";
import { firstNameForGreeting } from "@/lib/email/greeting-name";
import {
  emailCta,
  escHtml,
  renderEsiEmail,
  withEmailSocialText,
} from "@/lib/email/layout";
import { sendResendEmail } from "@/lib/email/resend";

export type CareersApplicationReceivedInput = {
  name: string;
  email: string;
  roleTitle: string;
  applicationId: string;
  earliestSlots: { startsAt: string; label: string }[];
  scheduleUrl: string;
};

/** Thank-you + earliest unofficial interview slots. */
export async function sendCareersApplicationReceivedEmail(
  input: CareersApplicationReceivedInput,
) {
  const firstName = firstNameForGreeting(input.name, input.email);
  const slotsText = input.earliestSlots.length
    ? input.earliestSlots.map((s) => `- ${s.label} ET`).join("\n")
    : "- (no open slots right now; reply to this email and we will find a time)";

  const subject = `Thank you for your Esi application · ${input.roleTitle}`;
  const text = withEmailSocialText(`Hi ${firstName},

Thank you for applying for ${input.roleTitle} at Esi. We received your application.

Next: book a short unofficial first interview.

Earliest open slots:
${slotsText}

Pick a time: ${input.scheduleUrl}

Zoom: ${ESI_BETA_ZOOM.joinUrl}

Replies come from ${productReplyTo()}.

Esi`);

  const slotsHtml = input.earliestSlots.length
    ? `<ul style="margin:0 0 16px;padding-left:20px;">${input.earliestSlots.map((s) => `<li style="margin:0 0 4px;">${escHtml(s.label)} ET</li>`).join("")}</ul>`
    : `<p style="margin:0 0 16px;">No open slots right now; reply to this email and we will find a time.</p>`;

  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(firstName)},</p>
  <p style="margin:0 0 16px;">Thank you for applying for <strong>${escHtml(input.roleTitle)}</strong>. We received your application.</p>
  <p style="margin:0 0 8px;"><strong>Next:</strong> book a short unofficial first interview.</p>
  <p style="margin:0 0 8px;"><strong>Earliest open slots</strong></p>
  ${slotsHtml}
  <p style="margin:0 0 16px;">${emailCta(input.scheduleUrl, "Pick a time →")}</p>
  <p style="margin:0;font-size:14px;color:#6b6b6b;">Zoom for the call: <a href="${escHtml(ESI_BETA_ZOOM.joinUrl)}" style="color:#155eef;">${escHtml(ESI_BETA_ZOOM.joinUrl)}</a></p>`;

  const html = renderEsiEmail({
    eyebrow: "Esi · Careers",
    title: "Thank you for your application",
    bodyHtml,
  });

  return sendResendEmail({
    to: [input.email],
    subject,
    html,
    text,
    replyTo: productReplyTo(),
  });
}

export type CareersInterviewInviteInput = {
  name: string;
  email: string;
  roleTitle: string;
  startsAt: string;
  endsAt: string;
  bookingId: string;
};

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

function buildInterviewIcs(input: CareersInterviewInviteInput): string {
  const icsDate = (iso: string) =>
    new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const esc = (v: string) =>
    v.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
  const summary = `Esi unofficial interview · ${input.roleTitle}`;
  const description = [
    "Unofficial first interview with the Esi team.",
    `Role: ${input.roleTitle}`,
    `Join Zoom: ${ESI_BETA_ZOOM.joinUrl}`,
    `Meeting ID: ${ESI_BETA_ZOOM.meetingIdDisplay}`,
  ].join("\n");

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Esi//Careers Interview//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:REQUEST",
    "BEGIN:VEVENT",
    `UID:${input.bookingId}@${mailboxDomain(calendarMailbox())}`,
    `DTSTAMP:${icsDate(new Date().toISOString())}`,
    `DTSTART:${icsDate(input.startsAt)}`,
    `DTEND:${icsDate(input.endsAt)}`,
    `SUMMARY:${esc(summary)}`,
    `DESCRIPTION:${esc(description)}`,
    `LOCATION:${esc(ESI_BETA_ZOOM.joinUrl)}`,
    `URL:${ESI_BETA_ZOOM.joinUrl}`,
    `ORGANIZER;CN=Esi:mailto:${calendarMailbox()}`,
    `ATTENDEE;CN=${esc(input.name)};RSVP=TRUE:mailto:${input.email}`,
    "STATUS:CONFIRMED",
    "SEQUENCE:0",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n") + "\r\n";
}

/** Calendar invite after the applicant picks an interview slot. */
export async function sendCareersInterviewInvite(input: CareersInterviewInviteInput) {
  const when = formatWhen(input.startsAt);
  const z = ESI_BETA_ZOOM;
  const firstName = firstNameForGreeting(input.name, input.email);
  const subject = `Calendar invite: Esi interview · ${when} ET`;
  const text = withEmailSocialText(`Hi ${firstName},

Your unofficial first interview for ${input.roleTitle} is booked.

When: ${when} ET
Join Zoom: ${z.joinUrl}
Meeting ID: ${z.meetingIdDisplay}

A calendar file (.ics) is attached.

Esi`);

  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(firstName)}, your unofficial first interview for <strong>${escHtml(input.roleTitle)}</strong> is confirmed.</p>
  <p style="margin:0 0 16px;"><strong>When:</strong> ${escHtml(when)} ET</p>
  <p style="margin:0 0 16px;">${emailCta(z.joinUrl, "Join Zoom Meeting")}</p>
  <p style="margin:0 0 16px;"><strong>Meeting ID:</strong> ${escHtml(z.meetingIdDisplay)}</p>
  <p style="margin:0;font-size:14px;color:#6b6b6b;">A calendar file is attached. Open it to add this to your calendar.</p>`;

  const html = renderEsiEmail({
    eyebrow: "Esi · Interview",
    title: "You're booked",
    bodyHtml,
  });

  const ics = buildInterviewIcs(input);
  return sendResendEmail({
    to: [input.email],
    subject,
    html,
    text,
    replyTo: productReplyTo(),
    attachments: [{ filename: "esi-interview.ics", content: Buffer.from(ics, "utf8").toString("base64") }],
  });
}
