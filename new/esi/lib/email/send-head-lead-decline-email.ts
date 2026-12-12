import { isResendConfigured, sendResendEmail } from "@/lib/email/resend";
import { productReplyTo } from "@/lib/config/doud-domain-env";
import { firstNameForGreeting } from "@/lib/email/greeting-name";
import { renderEsiEmail, withEmailSocialText, escHtml } from "@/lib/email/layout";

export type HeadLeadDeclineEmailInput = {
  to: string;
  name: string;
  note?: string | null;
};

/** Polite decline after Head Lead screening / review. */
export async function sendHeadLeadDeclineEmail(input: HeadLeadDeclineEmailInput) {
  if (!isResendConfigured()) {
    return { ok: false as const, reason: "not_configured" as const };
  }

  const firstName = firstNameForGreeting(input.name, input.to);
  const subject = "Thank you for applying as a Head Beta Lead";
  const note = input.note?.trim();

  const text = withEmailSocialText(`Hi ${firstName},

Thank you for applying as a Head Beta Lead at Esi. We reviewed your application carefully and are not able to offer a seat in this cohort.

${note ? `${note}\n\n` : ""}We appreciate the time you spent with us. If another fit opens later, we may reach out.

Esi`);

  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(firstName)},</p>
  <p style="margin:0 0 16px;">Thank you for applying as a Head Beta Lead. We reviewed your application carefully and are not able to offer a seat in this cohort.</p>
  ${note ? `<p style="margin:0 0 16px;font-size:14px;color:#6b6b6b;">${escHtml(note)}</p>` : ""}
  <p style="margin:0;">We appreciate the time you spent with us. If another fit opens later, we may reach out.</p>`;

  const html = renderEsiEmail({
    eyebrow: "Esi · Head Beta Lead",
    title: "Thank you for applying",
    bodyHtml,
  });

  return sendResendEmail({
    to: [input.to],
    subject,
    html,
    text,
    replyTo: productReplyTo(),
  });
}
