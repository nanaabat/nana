import { ESI_BETA_ZOOM } from "@/lib/beta/esi-zoom";
import { productReplyTo } from "@/lib/config/doud-domain-env";
import { firstNameForGreeting } from "@/lib/email/greeting-name";
import {
  emailCta,
  escHtml,
  renderEsiEmail,
  withEmailSocialText,
} from "@/lib/email/layout";
import { sendResendEmail } from "@/lib/email/resend";

export type HeadLeadApplicationReceivedInput = {
  name: string;
  email: string;
  /** Confirmed screening slot label (ET). */
  screeningLabel?: string;
  /** @deprecated Prefer screeningLabel once inline booking is live. */
  earliestSlots?: { label: string }[];
  scheduleUrl?: string;
};

/** Thank-you + Zoom for Head Beta Lead applications. */
export async function sendHeadLeadApplicationReceivedEmail(
  input: HeadLeadApplicationReceivedInput,
) {
  const firstName = firstNameForGreeting(input.name, input.email);
  const screening =
    input.screeningLabel?.trim() ||
    input.earliestSlots?.[0]?.label ||
    null;

  const subject = "Thank you for your Head Beta Lead application";
  const text = withEmailSocialText(`Hi ${firstName},

Thank you for applying as a Paid Head Beta Lead at Esi. We received your application${
    screening ? ` and reserved your screening call for ${screening} ET` : ""
  }.

Join Zoom: ${ESI_BETA_ZOOM.joinUrl}
Meeting ID: ${ESI_BETA_ZOOM.meetingIdDisplay}

Replies come from ${productReplyTo()}.

Esi`);

  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(firstName)},</p>
  <p style="margin:0 0 16px;">Thank you for applying as a Paid Head Beta Lead. We received your application${
    screening
      ? ` and reserved your screening call for <strong>${escHtml(screening)} ET</strong>`
      : ""
  }.</p>
  <p style="margin:0 0 16px;">${emailCta(ESI_BETA_ZOOM.joinUrl, "Join Zoom Meeting")}</p>
  <p style="margin:0;"><strong>Meeting ID:</strong> ${escHtml(ESI_BETA_ZOOM.meetingIdDisplay)}</p>`;

  const html = renderEsiEmail({
    eyebrow: "Esi · Head Beta Lead",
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
