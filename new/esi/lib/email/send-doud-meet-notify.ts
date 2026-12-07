import { getApplicationNotifyRecipients } from "@/lib/billing/admin";
import { env } from "@/config/env";
import { ESI_BETA_ZOOM } from "@/lib/beta/esi-zoom";
import { MEET_DOUD_TIME_ZONE } from "@/lib/doud-meet/slots";
import { firstNameForGreeting } from "@/lib/email/greeting-name";
import { emailCta, escHtml, renderEsiEmail, withEmailSocialText } from "@/lib/email/layout";
import { calendarMailbox, mailboxDomain, meetDoudFrom, productReplyTo } from "@/lib/config/doud-domain-env";
import { sendResendEmail } from "@/lib/email/resend";

/** Brand inbox. Meet Doud mail is sent from this address, not ESI_EMAIL_FROM. */
export const DOUD_MEET_FROM = meetDoudFrom();

export type DoudMeetNotifyInput = {
  name: string;
  email: string;
  company: string;
  location: string;
  teamSize: string;
  making: string;
  foundUs: string;
  notes: string | null;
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
    timeZone: MEET_DOUD_TIME_ZONE,
  });
}

function icsDate(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function icsEscape(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

export function buildDoudMeetIcs(input: DoudMeetNotifyInput): string {
  const z = ESI_BETA_ZOOM;
  const description = [
    "Doud demo with ESI.",
    "",
    `When: ${formatWhen(input.startsAt)} Eastern`,
    `Join: ${z.joinUrl}`,
    `Meeting ID: ${z.meetingIdDisplay}`,
    "",
    `${input.name} · ${input.email}`,
    input.company,
  ].join("\n");

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ESI//Doud Demo//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:REQUEST",
    "BEGIN:VEVENT",
    `UID:${input.bookingId}@${mailboxDomain(calendarMailbox())}`,
    `DTSTAMP:${icsDate(new Date().toISOString())}`,
    `DTSTART:${icsDate(input.startsAt)}`,
    `DTEND:${icsDate(input.endsAt)}`,
    "SUMMARY:Meet Doud",
    `DESCRIPTION:${icsEscape(description)}`,
    `LOCATION:${icsEscape(z.joinUrl)}`,
    `URL:${z.joinUrl}`,
    `ORGANIZER;CN=ESI:mailto:${productReplyTo()}`,
    `ATTENDEE;CN=${icsEscape(input.name)};RSVP=TRUE:mailto:${input.email}`,
    "STATUS:CONFIRMED",
    "SEQUENCE:0",
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return `${lines.join("\r\n")}\r\n`;
}

function icsAttachment(ics: string) {
  return {
    filename: "doud-demo.ics",
    content: Buffer.from(ics, "utf8").toString("base64"),
  };
}

/** Meeting link and scheduled time, to the person who filled the form. */
export async function sendDoudMeetGuestEmail(input: DoudMeetNotifyInput) {
  const when = formatWhen(input.startsAt);
  const z = ESI_BETA_ZOOM;
  const firstName = firstNameForGreeting(input.name, input.email);
  const subject = `Doud demo scheduled · ${when} ET`;
  const text = withEmailSocialText(`Hi ${firstName},

Your Doud demo is scheduled.

When: ${when} Eastern
Join: ${z.joinUrl}
Meeting ID: ${z.meetingIdDisplay}

A calendar file is attached.

ESI
${productReplyTo()}`);

  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(firstName)},</p>
  <p style="margin:0 0 16px;">Your Doud demo is scheduled.</p>
  <p style="margin:0 0 16px;"><strong>When:</strong> ${escHtml(when)} Eastern</p>
  <p style="margin:0 0 16px;">${emailCta(z.joinUrl, "Join the meeting")}</p>
  <p style="margin:0 0 16px;"><strong>Meeting ID:</strong> ${escHtml(z.meetingIdDisplay)}</p>
  <p style="margin:0;font-size:14px;color:#6b6b6b;">A calendar file is attached. Open it to add this time.</p>`;

  const html = renderEsiEmail({
    eyebrow: "ESI · Doud demo",
    title: "You are on the calendar",
    bodyHtml,
  });

  return sendResendEmail({
    to: [input.email],
    subject,
    html,
    text,
    from: DOUD_MEET_FROM,
    replyTo: productReplyTo(),
    attachments: [icsAttachment(buildDoudMeetIcs(input))],
  });
}

/** Scheduled notice to admins, with the form answers and the same meeting link. */
export async function sendDoudMeetAdminEmail(input: DoudMeetNotifyInput) {
  const booker = input.email.trim().toLowerCase();
  const to = getApplicationNotifyRecipients([productReplyTo()]).filter((addr) => addr !== booker);
  if (!to.length) return { ok: false as const, reason: "no_admins" as const };

  const when = formatWhen(input.startsAt);
  const z = ESI_BETA_ZOOM;
  const adminUrl = `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/admin/application?lane=doud_demo`;
  const notesLine = input.notes ? `\nNotes: ${input.notes}` : "";
  const subject = `Doud DEMO Interest scheduled · ${input.name} · ${when}`;
  const text = `Doud DEMO Interest scheduled

Name: ${input.name}
Email: ${input.email}
Company or school: ${input.company}
Where: ${input.location}
Team size: ${input.teamSize}
Making: ${input.making}
Found us: ${input.foundUs}${notesLine}
When: ${when} Eastern
Join: ${z.joinUrl}
Meeting ID: ${z.meetingIdDisplay}
Booking id: ${input.bookingId}

Admin: ${adminUrl}
`;
  const notesHtml = input.notes
    ? `<p style="margin:0 0 12px;"><strong>Notes:</strong> ${escHtml(input.notes)}</p>`
    : "";
  const bodyHtml = `
  <p style="margin:0 0 12px;">A Doud demo is scheduled.</p>
  <p style="margin:0 0 12px;"><strong>Name:</strong> ${escHtml(input.name)}</p>
  <p style="margin:0 0 12px;"><strong>Email:</strong> <a href="mailto:${escHtml(input.email)}">${escHtml(input.email)}</a></p>
  <p style="margin:0 0 12px;"><strong>Company or school:</strong> ${escHtml(input.company)}</p>
  <p style="margin:0 0 12px;"><strong>Where:</strong> ${escHtml(input.location)}</p>
  <p style="margin:0 0 12px;"><strong>Team size:</strong> ${escHtml(input.teamSize)}</p>
  <p style="margin:0 0 12px;"><strong>Making:</strong> ${escHtml(input.making)}</p>
  <p style="margin:0 0 12px;"><strong>Found us:</strong> ${escHtml(input.foundUs)}</p>
  ${notesHtml}
  <p style="margin:0 0 12px;"><strong>When:</strong> ${escHtml(when)} Eastern</p>
  <p style="margin:0 0 16px;">${emailCta(z.joinUrl, "Join the meeting")}</p>
  <p style="margin:0 0 16px;"><strong>Meeting ID:</strong> ${escHtml(z.meetingIdDisplay)}</p>
  <p style="margin:0;">${emailCta(adminUrl, "Open Doud DEMO Interest")}</p>`;
  const html = renderEsiEmail({
    eyebrow: "ESI · Doud DEMO Interest",
    title: "Doud demo scheduled",
    bodyHtml,
    includeSocial: false,
  });

  return sendResendEmail({
    to,
    subject,
    html,
    text,
    from: DOUD_MEET_FROM,
    replyTo: input.email,
    attachments: [icsAttachment(buildDoudMeetIcs(input))],
  });
}

export async function sendDoudMeetNotify(input: DoudMeetNotifyInput) {
  const [guest, admin] = await Promise.all([
    sendDoudMeetGuestEmail(input),
    sendDoudMeetAdminEmail(input),
  ]);
  return {
    ok: guest.ok || admin.ok,
    guest: guest.ok,
    admin: admin.ok,
    reason: guest.ok || admin.ok ? undefined : ("reason" in guest ? guest.reason : "send_failed"),
  };
}
