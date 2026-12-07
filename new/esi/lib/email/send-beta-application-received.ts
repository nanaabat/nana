import { env } from "@/config/env";
import { productReplyTo } from "@/lib/config/doud-domain-env";
import { ESI_BETA_ZOOM } from "@/lib/beta/esi-zoom";
import { firstNameForGreeting } from "@/lib/email/greeting-name";
import {
  emailCta,
  escHtml,
  renderEsiEmail,
  withEmailSocialText,
} from "@/lib/email/layout";
import { sendResendEmail } from "@/lib/email/resend";

export type BetaApplicationReceivedInput = {
  name?: string | null;
  email: string;
  kickoffStartsAt?: string | null;
  /** Embed Zoom join details in the thank-you (default true). */
  includeZoomLink?: boolean;
};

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
  const name = firstNameForGreeting(input.name, input.email);
  const kickoff = input.kickoffStartsAt ? formatKickoff(input.kickoffStartsAt) : null;
  const includeZoom = input.includeZoomLink !== false;
  const z = ESI_BETA_ZOOM;

  const subject = "Thank you for your Esi beta application";
  const text = withEmailSocialText(`Hi ${name},

Thank you for applying to the Esi beta. We received it and will review soon.
${kickoff ? `\nYour booked kickoff: ${kickoff} ET\n` : ""}
${
  includeZoom
    ? `Join Zoom: ${z.joinUrl}
Meeting ID: ${z.meetingIdDisplay}

A calendar invite is on the way when a slot is booked.
`
    : ""
}If we move you forward, we email the Beta Program Agreement to sign. After you sign and we approve, your invite code comes from ${productReplyTo()}.

Esi`);

  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(name)},</p>
  <p style="margin:0 0 16px;">Thank you for applying to the Esi beta. We received it and will review soon.</p>
  ${
    kickoff
      ? `<p style="margin:0 0 16px;"><strong>Your booked kickoff:</strong> ${escHtml(kickoff)} ET</p>`
      : ""
  }
  ${
    includeZoom
      ? `<p style="margin:0 0 16px;">${emailCta(z.joinUrl, "Join Zoom Meeting")}</p>
  <p style="margin:0 0 16px;"><strong>Meeting ID:</strong> ${escHtml(z.meetingIdDisplay)}</p>
  <p style="margin:0 0 16px;font-size:14px;color:#6b6b6b;">A calendar invite with this Zoom link is also sent when your slot is booked.</p>`
      : ""
  }
  <p style="margin:0;">If we move you forward, we email the <strong>Beta Program Agreement</strong> to sign. After you sign and we approve, your invite code comes from <strong>${productReplyTo()}</strong>.</p>`;

  const html = renderEsiEmail({
    eyebrow: "Esi · Thank you",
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
