import { env } from "@/config/env";
import { ESI_BETA_ZOOM } from "@/lib/beta/esi-zoom";
import { sendResendEmail } from "@/lib/email/resend";

export type BetaApplicationReceivedInput = {
  name?: string | null;
  email: string;
  kickoffStartsAt?: string | null;
  /** Embed Zoom join details in the thank-you (default true). */
  includeZoomLink?: boolean;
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

/** Thank-you to the applicant that Esi received their beta application. */
export async function sendBetaApplicationReceivedEmail(input: BetaApplicationReceivedInput) {
  const name = input.name?.trim() || "there";
  const kickoff = input.kickoffStartsAt ? formatKickoff(input.kickoffStartsAt) : null;
  const includeZoom = input.includeZoomLink !== false;
  const z = ESI_BETA_ZOOM;

  const subject = "Thank you for your Esi beta application";
  const text = `Hi ${name},

Thank you for applying to the Esi beta.

The Esi team received your application and will review it soon.
${kickoff ? `\nYour booked kickoff: ${kickoff} ET\n` : ""}
${
  includeZoom
    ? `Join Zoom for your call:
${z.joinUrl}
Meeting ID: ${z.meetingIdDisplay}

A separate calendar invite with the Zoom link is also on the way when a slot is booked.
`
    : ""
}If we accept you, your personal invite code is emailed from admin@tryesi.com.

Esi
`;

  const html = `<!DOCTYPE html>
<html><body style="font-family: Georgia, serif; line-height: 1.6; max-width: 640px; margin: 0 auto; padding: 24px; color: #1a1a1a;">
  <p style="font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; color: #666;">Esi · Thank you</p>
  <h1 style="font-size: 24px; font-weight: 500;">Thank you for your application</h1>
  <p>Hi ${esc(name)},</p>
  <p>Thank you for applying to the Esi beta. The team received your application and will review it soon.</p>
  ${
    kickoff
      ? `<p><strong>Your booked kickoff:</strong> ${esc(kickoff)} ET</p>`
      : ""
  }
  ${
    includeZoom
      ? `<p><a href="${esc(z.joinUrl)}" style="display:inline-block;background:#1a1a1a;color:#fff;text-decoration:none;padding:12px 20px;border-radius:999px;">Join Zoom Meeting</a></p>
  <p><strong>Meeting ID:</strong> ${esc(z.meetingIdDisplay)}</p>
  <p style="font-size:14px;color:#555;">A calendar invite with this Zoom link is also sent when your slot is booked.</p>`
      : ""
  }
  <p>If we accept you, your personal invite code is emailed from <strong>admin@tryesi.com</strong>.</p>
  <p style="color:#888;margin-top:32px;">Esi</p>
</body></html>`;

  return sendResendEmail({
    to: [input.email],
    subject,
    html,
    text,
    replyTo: "admin@tryesi.com",
  });
}
