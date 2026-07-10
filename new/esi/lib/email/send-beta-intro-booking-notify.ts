import { parseAdminEmails } from "@/lib/billing/admin";
import { env } from "@/config/env";
import { sendResendEmail } from "@/lib/email/resend";
import { hostDisplayName } from "@/lib/scheduling/beta-intro-config";

const BOOKING_NOTIFY_EMAIL = "admin@tryesi.com";

export type BetaIntroBookingNotifyInput = {
  applicantEmail: string;
  startsAt: string;
  endsAt: string;
  hostEmail: string;
  bookingId: string;
};

function bookingNotifyRecipients(): string[] {
  const admins = parseAdminEmails();
  const set = new Set<string>([BOOKING_NOTIFY_EMAIL, ...admins]);
  return [...set];
}

export async function sendBetaIntroBookingNotify(input: BetaIntroBookingNotifyInput) {
  const to = bookingNotifyRecipients();
  const adminUrl = `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/admin?tab=beta_program`;
  const timeZone = env.ESI_BETA_SCHEDULER_TIMEZONE?.trim() || "America/New_York";
  const when = new Date(input.startsAt).toLocaleString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  });
  const host = `${hostDisplayName(input.hostEmail)} · ${input.hostEmail}`;

  const subject = `Meeting scheduled: ${input.applicantEmail} · ${when}`;
  const text = `You have a meeting scheduled

Applicant: ${input.applicantEmail}
When: ${when} (${timeZone})
Host: ${host}
Booking id: ${input.bookingId}

Admin: ${adminUrl}
`;

  const html = `<!DOCTYPE html>
<html><body style="font-family: Georgia, serif; line-height: 1.6; max-width: 560px; margin: 0 auto; padding: 24px;">
  <p style="font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; color: #666;">Esi · Intro booking</p>
  <h1 style="font-size: 22px; font-weight: 500;">Meeting scheduled</h1>
  <p><strong>Applicant:</strong> <a href="mailto:${input.applicantEmail}">${input.applicantEmail}</a></p>
  <p><strong>When:</strong> ${when}</p>
  <p><strong>Host:</strong> ${host}</p>
  <p><a href="${adminUrl}" style="display:inline-block;background:#1a1a1a;color:#fff;text-decoration:none;padding:10px 18px;border-radius:999px;">Open admin</a></p>
</body></html>`;

  return sendResendEmail({ to, subject, html, text });
}
