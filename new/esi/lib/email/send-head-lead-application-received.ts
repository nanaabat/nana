import { ESI_BETA_ZOOM } from "@/lib/beta/esi-zoom";
import { sendResendEmail } from "@/lib/email/resend";

export type HeadLeadApplicationReceivedInput = {
  name: string;
  email: string;
  earliestSlots?: { label: string }[];
  scheduleUrl?: string;
};

function esc(value: string): string {
  return value.replace(/</g, "&lt;");
}

/** Thank-you + Zoom for Head Beta Lead applications. */
export async function sendHeadLeadApplicationReceivedEmail(
  input: HeadLeadApplicationReceivedInput,
) {
  const slots =
    input.earliestSlots?.length
      ? input.earliestSlots.map((s) => `- ${s.label} ET`).join("\n")
      : null;

  const subject = "Thank you for your Head Beta Lead application";
  const text = `Hi ${input.name},

Thank you for applying as a Paid Head Beta Lead at Esi.

The Esi team received your application. We will follow up about a short screening call.

Join Zoom for program calls:
${ESI_BETA_ZOOM.joinUrl}
Meeting ID: ${ESI_BETA_ZOOM.meetingIdDisplay}

${slots ? `Earliest screening slots:\n${slots}\n` : ""}${
    input.scheduleUrl ? `Book a screening time: ${input.scheduleUrl}\n` : ""
  }
Replies come from admin@tryesi.com.

Esi
`;

  const slotsHtml = input.earliestSlots?.length
    ? `<p><strong>Earliest screening slots</strong></p><ul>${input.earliestSlots
        .map((s) => `<li>${esc(s.label)} ET</li>`)
        .join("")}</ul>`
    : "";

  const html = `<!DOCTYPE html>
<html><body style="font-family: Georgia, serif; line-height: 1.6; max-width: 640px; margin: 0 auto; padding: 24px; color: #1a1a1a;">
  <p style="font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; color: #666;">Esi · Head Beta Lead</p>
  <h1 style="font-size: 24px; font-weight: 500;">Thank you for your application</h1>
  <p>Hi ${esc(input.name)},</p>
  <p>Thank you for applying as a Paid Head Beta Lead. The Esi team received your application and will follow up about a short screening call.</p>
  <p><a href="${esc(ESI_BETA_ZOOM.joinUrl)}" style="display:inline-block;background:#1a1a1a;color:#fff;text-decoration:none;padding:12px 20px;border-radius:999px;">Join Zoom Meeting</a></p>
  <p><strong>Meeting ID:</strong> ${esc(ESI_BETA_ZOOM.meetingIdDisplay)}</p>
  ${slotsHtml}
  ${
    input.scheduleUrl
      ? `<p><a href="${esc(input.scheduleUrl)}">Book a screening time →</a></p>`
      : ""
  }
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
