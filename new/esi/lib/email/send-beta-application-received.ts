import { env } from "@/config/env";
import { sendResendEmail } from "@/lib/email/resend";

export type BetaApplicationReceivedInput = {
  name?: string | null;
  email: string;
  kickoffStartsAt?: string | null;
};

function esc(value: string): string {
  return value.replace(/</g, "&lt;");
}

function formatKickoff(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: env.ESI_BETA_SCHEDULER_TIMEZONE?.trim() || "America/New_York",
  });
}

/** Confirm to the applicant that Esi received their beta application. */
export async function sendBetaApplicationReceivedEmail(input: BetaApplicationReceivedInput) {
  const name = input.name?.trim() || "there";
  const kickoff = input.kickoffStartsAt ? formatKickoff(input.kickoffStartsAt) : null;

  const subject = "We received your Esi beta application";
  const text = `Hi ${name},

The Esi team received your beta application.

${kickoff ? `Your booked kickoff: ${kickoff} ET\n\n` : ""}We review applications in order. If we accept you, your personal invite code is emailed from admin@tryesi.com.

If you booked a call, check your inbox for the Zoom meeting setup email with the join link.

Esi
`;

  const html = `<!DOCTYPE html>
<html><body style="font-family: Georgia, serif; line-height: 1.6; max-width: 640px; margin: 0 auto; padding: 24px; color: #1a1a1a;">
  <p style="font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; color: #666;">Esi · Application</p>
  <h1 style="font-size: 24px; font-weight: 500;">Application received</h1>
  <p>Hi ${esc(name)},</p>
  <p>The Esi team received your beta application.</p>
  ${
    kickoff
      ? `<p><strong>Your booked kickoff:</strong> ${esc(kickoff)} ET</p>`
      : ""
  }
  <p>We review applications in order. If we accept you, your personal invite code is emailed from <strong>admin@tryesi.com</strong>.</p>
  <p>If you booked a call, check your inbox for the Zoom meeting setup email with the join link.</p>
  <p style="color:#888;margin-top:32px;">Esi</p>
</body></html>`;

  return sendResendEmail({
    to: [input.email],
    subject,
    html,
    text,
  });
}
