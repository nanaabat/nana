import {
  contactSalesContact,
  contactSalesTopicLabel,
  type ContactSalesTopicId,
} from "@/lib/contact-sales/contact-sales-content";
import { sendResendEmail } from "@/lib/email/resend";

export type ContactSalesInput = {
  email: string;
  company: string;
  topic: ContactSalesTopicId;
  message: string;
};

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export async function sendContactSalesNotify(input: ContactSalesInput) {
  const topicLabel = contactSalesTopicLabel(input.topic);
  const to = [contactSalesContact.email];
  const subject = `Esi sales inquiry: ${topicLabel} (${input.email})`;

  const text = `New contact sales inquiry

Email: ${input.email}
Company: ${input.company || "(not provided)"}
Topic: ${topicLabel}
Message:
${input.message || "(none)"}
`;

  const html = `<!DOCTYPE html>
<html><body style="font-family: Georgia, serif; line-height: 1.6; max-width: 640px; margin: 0 auto; padding: 24px;">
  <p style="font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; color: #666;">Esi · Contact sales</p>
  <h1 style="font-size: 22px; font-weight: 500;">New sales inquiry</h1>
  <p><strong>Email:</strong> <a href="mailto:${escapeHtml(input.email)}">${escapeHtml(input.email)}</a></p>
  ${input.company ? `<p><strong>Company:</strong> ${escapeHtml(input.company)}</p>` : ""}
  <p><strong>Topic:</strong> ${escapeHtml(topicLabel)}</p>
  ${
    input.message
      ? `<p><strong>Message</strong></p><p style="white-space: pre-wrap;">${escapeHtml(input.message)}</p>`
      : ""
  }
</body></html>`;

  return sendResendEmail({
    to,
    subject,
    html,
    text,
  });
}
