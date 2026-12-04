import { getApplicationNotifyRecipients } from "@/lib/billing/admin";
import { productReplyTo } from "@/lib/config/doud-domain-env";
import { env } from "@/config/env";
import { emailCta, escHtml, renderEsiEmail } from "@/lib/email/layout";
import { sendResendEmail } from "@/lib/email/resend";
import { hostDisplayName } from "@/lib/scheduling/beta-intro-config";

export type BetaIntroBookingNotifyInput = {
  applicantEmail: string;
  startsAt: string;
  endsAt: string;
  hostEmail: string;
  bookingId: string;
  /** Optional subject prefix, e.g. careers interview vs beta intro. */
  kindLabel?: string;
};

export async function sendBetaIntroBookingNotify(input: BetaIntroBookingNotifyInput) {
  const to = getApplicationNotifyRecipients().filter(
    (addr) => addr !== input.applicantEmail.trim().toLowerCase(),
  );
  if (!to.length) {
    return { ok: false as const, reason: "no_admins" as const };
  }
  const adminUrl = `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/admin/growth`;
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

  const kind = input.kindLabel?.trim() || "Intro booking";
  const subject = `Meeting scheduled: ${input.applicantEmail} · ${when}`;
  const text = `You have a meeting scheduled

Kind: ${kind}
Applicant: ${input.applicantEmail}
When: ${when} (${timeZone})
Host: ${host}
Booking id: ${input.bookingId}

Admin: ${adminUrl}
`;

  const bodyHtml = `
  <p style="margin:0 0 12px;"><strong>Applicant:</strong> <a href="mailto:${escHtml(input.applicantEmail)}" style="color:#155eef;">${escHtml(input.applicantEmail)}</a></p>
  <p style="margin:0 0 12px;"><strong>When:</strong> ${escHtml(when)}</p>
  <p style="margin:0 0 16px;"><strong>Host:</strong> ${escHtml(host)}</p>
  <p style="margin:0;">${emailCta(adminUrl, "Open admin")}</p>`;

  const html = renderEsiEmail({
    eyebrow: `Esi · ${kind}`,
    title: "Meeting scheduled",
    bodyHtml,
    includeSocial: false,
  });

  return sendResendEmail({ to, subject, html, text, replyTo: productReplyTo() });
}
