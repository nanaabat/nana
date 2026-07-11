import { ESI_BETA_ZOOM } from "@/lib/beta/esi-zoom";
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
  earliestSlots?: { label: string }[];
  scheduleUrl?: string;
};

/** Thank-you + Zoom for Head Beta Lead applications. */
export async function sendHeadLeadApplicationReceivedEmail(
  input: HeadLeadApplicationReceivedInput,
) {
  const firstName = firstNameForGreeting(input.name, input.email);
  const slots =
    input.earliestSlots?.length
      ? input.earliestSlots.map((s) => `- ${s.label} ET`).join("\n")
      : null;

  const subject = "Thank you for your Head Beta Lead application";
  const text = withEmailSocialText(`Hi ${firstName},

Thank you for applying as a Paid Head Beta Lead at Esi. We received your application and will follow up about a short screening call.

Join Zoom: ${ESI_BETA_ZOOM.joinUrl}
Meeting ID: ${ESI_BETA_ZOOM.meetingIdDisplay}

${slots ? `Earliest screening slots:\n${slots}\n` : ""}${
    input.scheduleUrl ? `Book a screening time: ${input.scheduleUrl}\n` : ""
  }
Replies come from admin@tryesi.com.

Esi`);

  const slotsHtml = input.earliestSlots?.length
    ? `<p style="margin:16px 0 8px;"><strong>Earliest screening slots</strong></p><ul style="margin:0 0 16px;padding-left:20px;">${input.earliestSlots
        .map((s) => `<li style="margin:0 0 4px;">${escHtml(s.label)} ET</li>`)
        .join("")}</ul>`
    : "";

  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(firstName)},</p>
  <p style="margin:0 0 16px;">Thank you for applying as a Paid Head Beta Lead. We received your application and will follow up about a short screening call.</p>
  <p style="margin:0 0 16px;">${emailCta(ESI_BETA_ZOOM.joinUrl, "Join Zoom Meeting")}</p>
  <p style="margin:0 0 16px;"><strong>Meeting ID:</strong> ${escHtml(ESI_BETA_ZOOM.meetingIdDisplay)}</p>
  ${slotsHtml}
  ${
    input.scheduleUrl
      ? `<p style="margin:0;"><a href="${escHtml(input.scheduleUrl)}" style="color:#f2f2f2;">Book a screening time →</a></p>`
      : ""
  }`;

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
    replyTo: "admin@tryesi.com",
  });
}
