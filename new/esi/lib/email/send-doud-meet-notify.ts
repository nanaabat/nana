import { getApplicationNotifyRecipients } from "@/lib/billing/admin";
import { env } from "@/config/env";
import { emailCta, escHtml, renderEsiEmail } from "@/lib/email/layout";
import { sendResendEmail } from "@/lib/email/resend";
import { MEET_DOUD_TIME_ZONE } from "@/lib/doud-meet/slots";

export async function sendDoudMeetNotify(input: {
  name: string;
  email: string;
  company: string;
  location: string;
  teamSize: string;
  making: string;
  foundUs: string;
  notes: string | null;
  startsAt: string;
  bookingId: string;
}) {
  const to = getApplicationNotifyRecipients().filter((addr) => addr !== input.email.trim().toLowerCase());
  if (!to.length) return { ok: false as const, reason: "no_admins" as const };

  const when = new Date(input.startsAt).toLocaleString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: MEET_DOUD_TIME_ZONE,
  });
  const adminUrl = `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/admin/beta`;
  const subject = `Meet Doud: ${input.name} · ${when}`;
  const notesLine = input.notes ? `\nNotes: ${input.notes}` : "";
  const text = `Meet Doud booked

Name: ${input.name}
Email: ${input.email}
Company or school: ${input.company}
Where: ${input.location}
Team size: ${input.teamSize}
Making: ${input.making}
Found us: ${input.foundUs}${notesLine}
When: ${when} (${MEET_DOUD_TIME_ZONE})
Booking id: ${input.bookingId}

Admin: ${adminUrl}
`;
  const notesHtml = input.notes
    ? `<p style="margin:0 0 12px;"><strong>Notes:</strong> ${escHtml(input.notes)}</p>`
    : "";
  const bodyHtml = `
  <p style="margin:0 0 12px;"><strong>Name:</strong> ${escHtml(input.name)}</p>
  <p style="margin:0 0 12px;"><strong>Email:</strong> <a href="mailto:${escHtml(input.email)}">${escHtml(input.email)}</a></p>
  <p style="margin:0 0 12px;"><strong>Company or school:</strong> ${escHtml(input.company)}</p>
  <p style="margin:0 0 12px;"><strong>Where:</strong> ${escHtml(input.location)}</p>
  <p style="margin:0 0 12px;"><strong>Team size:</strong> ${escHtml(input.teamSize)}</p>
  <p style="margin:0 0 12px;"><strong>Making:</strong> ${escHtml(input.making)}</p>
  <p style="margin:0 0 12px;"><strong>Found us:</strong> ${escHtml(input.foundUs)}</p>
  ${notesHtml}
  <p style="margin:0 0 16px;"><strong>When:</strong> ${escHtml(when)} (${escHtml(MEET_DOUD_TIME_ZONE)})</p>
  <p style="margin:0;">${emailCta(adminUrl, "Open admin")}</p>`;
  const html = renderEsiEmail({
    eyebrow: "Esi · Meet Doud",
    title: "Meet Doud booked",
    bodyHtml,
    includeSocial: false,
  });

  return sendResendEmail({ to, subject, html, text, replyTo: input.email });
}
