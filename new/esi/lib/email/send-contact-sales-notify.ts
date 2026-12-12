import { getApplicationNotifyRecipients } from "@/lib/billing/admin";
import { productReplyTo } from "@/lib/config/doud-domain-env";
import { resolveMarketingAppOrigin } from "@/lib/config/public-hosts";
import {
  contactSalesTopicLabel,
  type ContactSalesTopicId,
} from "@/lib/contact-sales/contact-sales-content";
import { emailCta, escHtml, renderEsiEmail } from "@/lib/email/layout";
import { sendResendEmail } from "@/lib/email/resend";

export type ContactSalesInput = {
  email: string;
  company: string;
  topic: ContactSalesTopicId;
  message: string;
  /** Deep link into Sales lane of applications inbox. */
  adminInboxUrl?: string;
  inquiryId?: string;
  priority?: "normal" | "high";
};

export async function sendContactSalesNotify(input: ContactSalesInput) {
  const to = getApplicationNotifyRecipients();
  if (!to.length) {
    return { ok: false as const, reason: "no_admins" as const };
  }

  const topicLabel = contactSalesTopicLabel(input.topic);
  const subject = `Esi sales inquiry: ${topicLabel} (${input.email})`;
  const inboxUrl =
    input.adminInboxUrl?.trim() ||
    `${resolveMarketingAppOrigin()}/admin/application?lane=sales`;

  const text = `New contact sales inquiry

Email: ${input.email}
Company: ${input.company || "(not provided)"}
Topic: ${topicLabel}
${input.inquiryId ? `Inquiry: ${input.inquiryId}\n` : ""}Message:
${input.message || "(none)"}

Review in Applications (Sales): ${inboxUrl}
`;

  const bodyHtml = `
  <p style="margin:0 0 12px;"><strong>Email:</strong> <a href="mailto:${escHtml(input.email)}" style="color:#155eef;">${escHtml(input.email)}</a></p>
  ${input.company ? `<p style="margin:0 0 12px;"><strong>Company:</strong> ${escHtml(input.company)}</p>` : ""}
  <p style="margin:0 0 12px;"><strong>Topic:</strong> ${escHtml(topicLabel)}</p>
  ${
    input.message
      ? `<p style="margin:16px 0 8px;"><strong>Message</strong></p><p style="margin:0;white-space:pre-wrap;">${escHtml(input.message)}</p>`
      : ""
  }
  <p style="margin:20px 0 0;">${emailCta(inboxUrl, "Open Sales inbox →")}</p>
  <p style="margin:12px 0 0;font-size:13px;color:#6b6b6b;">Review importance and prep before the call. Prospect also received open slots to book.</p>`;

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
    replyTo: productReplyTo(),
  });
}
