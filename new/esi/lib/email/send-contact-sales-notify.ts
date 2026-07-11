import { getApplicationNotifyRecipients } from "@/lib/billing/admin";
import {
  contactSalesTopicLabel,
  type ContactSalesTopicId,
} from "@/lib/contact-sales/contact-sales-content";
import { escHtml, renderEsiEmail } from "@/lib/email/layout";
import { sendResendEmail } from "@/lib/email/resend";

export type ContactSalesInput = {
  email: string;
  company: string;
  topic: ContactSalesTopicId;
  message: string;
};

export async function sendContactSalesNotify(input: ContactSalesInput) {
  const to = getApplicationNotifyRecipients();
  if (!to.length) {
    return { ok: false as const, reason: "no_admins" as const };
  }

  const topicLabel = contactSalesTopicLabel(input.topic);
  const subject = `Esi sales inquiry: ${topicLabel} (${input.email})`;

  const text = `New contact sales inquiry

Email: ${input.email}
Company: ${input.company || "(not provided)"}
Topic: ${topicLabel}
Message:
${input.message || "(none)"}
`;

  const bodyHtml = `
  <p style="margin:0 0 12px;"><strong>Email:</strong> <a href="mailto:${escHtml(input.email)}" style="color:#f2f2f2;">${escHtml(input.email)}</a></p>
  ${input.company ? `<p style="margin:0 0 12px;"><strong>Company:</strong> ${escHtml(input.company)}</p>` : ""}
  <p style="margin:0 0 12px;"><strong>Topic:</strong> ${escHtml(topicLabel)}</p>
  ${
    input.message
      ? `<p style="margin:16px 0 8px;"><strong>Message</strong></p><p style="margin:0;white-space:pre-wrap;">${escHtml(input.message)}</p>`
      : ""
  }`;

  const html = renderEsiEmail({
    eyebrow: "Esi · Contact sales",
    title: "New sales inquiry",
    bodyHtml,
    includeSocial: false,
  });

  return sendResendEmail({
    to,
    subject,
    html,
    text,
    replyTo: input.email,
  });
}
