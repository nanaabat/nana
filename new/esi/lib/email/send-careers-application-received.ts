import { env } from "@/config/env";
import { ESI_BETA_ZOOM } from "@/lib/beta/esi-zoom";
import { sendResendEmail } from "@/lib/email/resend";

export type CareersApplicationReceivedInput = {
  name: string;
  email: string;
  roleTitle: string;
  applicationId: string;
  earliestSlots: { startsAt: string; label: string }[];
  scheduleUrl: string;
};

function esc(value: string): string {
  return value.replace(/</g, "&lt;");
}

/** Thank-you + earliest unofficial interview slots. */
export async function sendCareersApplicationReceivedEmail(
  input: CareersApplicationReceivedInput,
) {
  const slotsText = input.earliestSlots.length
    ? input.earliestSlots.map((s) => `- ${s.label} ET`).join("\n")
    : "- (no open slots right now — reply to this email and we will find a time)";

  const subject = `Thank you for your Esi application · ${input.roleTitle}`;
  const text = `Hi ${input.name},

Thank you for applying for ${input.roleTitle} at Esi.

We received your application. Next step: book a short unofficial first interview.

Earliest open slots:
${slotsText}

Pick a time here:
${input.scheduleUrl}

Zoom for the call: ${ESI_BETA_ZOOM.joinUrl}

Replies come from admin@tryesi.com.

Esi
`;

  const slotsHtml = input.earliestSlots.length
    ? `<ul>${input.earliestSlots.map((s) => `<li>${esc(s.label)} ET</li>`).join("")}</ul>`
    : `<p>No open slots right now — reply to this email and we will find a time.</p>`;

  const html = `<!DOCTYPE html>
<html><body style="font-family: Georgia, serif; line-height: 1.6; max-width: 640px; margin: 0 auto; padding: 24px; color: #1a1a1a;">
  <p style="font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; color: #666;">Esi · Careers</p>
  <h1 style="font-size: 24px; font-weight: 500;">Thank you for your application</h1>
  <p>Hi ${esc(input.name)},</p>
  <p>Thank you for applying for <strong>${esc(input.roleTitle)}</strong>. We received your application.</p>
  <p><strong>Next:</strong> book a short unofficial first interview.</p>
  <p><strong>Earliest open slots</strong></p>
  ${slotsHtml}
  <p><a href="${esc(input.scheduleUrl)}" style="display:inline-block;background:#1a1a1a;color:#fff;text-decoration:none;padding:12px 20px;border-radius:999px;">Pick a time →</a></p>
  <p>Zoom for the call: <a href="${esc(ESI_BETA_ZOOM.joinUrl)}">${esc(ESI_BETA_ZOOM.joinUrl)}</a></p>
  <p style="color:#888;margin-top:32px;">Esi · admin@tryesi.com</p>
</body></html>`;

  return sendResendEmail({
    to: [input.email],
    subject,
    html,
    text,
    replyTo: "admin@tryesi.com",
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
    `UID:${input.bookingId}@tryesi.com`,
    `DTSTAMP:${icsDate(new Date().toISOString())}`,
    `DTSTART:${icsDate(input.startsAt)}`,
    `DTEND:${icsDate(input.endsAt)}`,
    `SUMMARY:${esc(summary)}`,
    `DESCRIPTION:${esc(description)}`,
    `LOCATION:${esc(ESI_BETA_ZOOM.joinUrl)}`,
    `URL:${ESI_BETA_ZOOM.joinUrl}`,
    "ORGANIZER;CN=Esi:mailto:admin@tryesi.com",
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
  const subject = `Calendar invite: Esi interview · ${when} ET`;
  const text = `Hi ${input.name},

Your unofficial first interview for ${input.roleTitle} is booked.

When: ${when} ET
Join Zoom: ${z.joinUrl}
Meeting ID: ${z.meetingIdDisplay}

A calendar file (.ics) is attached.

Esi
`;

  const html = `<!DOCTYPE html>
<html><body style="font-family: Georgia, serif; line-height: 1.6; max-width: 640px; margin: 0 auto; padding: 24px; color: #1a1a1a;">
  <p style="font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; color: #666;">Esi · Interview</p>
  <h1 style="font-size: 24px; font-weight: 500;">You're booked</h1>
  <p>Hi ${esc(input.name)}, your unofficial first interview for <strong>${esc(input.roleTitle)}</strong> is confirmed.</p>
  <p><strong>When:</strong> ${esc(when)} ET</p>
  <p><a href="${esc(z.joinUrl)}" style="display:inline-block;background:#1a1a1a;color:#fff;text-decoration:none;padding:12px 20px;border-radius:999px;">Join Zoom Meeting</a></p>
  <p><strong>Meeting ID:</strong> ${esc(z.meetingIdDisplay)}</p>
  <p style="font-size:14px;color:#555;">A calendar file is attached — open it to add this to your calendar.</p>
  <p style="color:#888;margin-top:32px;">Esi</p>
</body></html>`;

  const ics = buildInterviewIcs(input);
  return sendResendEmail({
    to: [input.email],
    subject,
    html,
    text,
    replyTo: "admin@tryesi.com",
    attachments: [{ filename: "esi-interview.ics", content: Buffer.from(ics, "utf8").toString("base64") }],
  });
}
