import { env } from "@/config/env";
import {
  absoluteLegalUrl,
  BETA_AGREEMENT,
  COMPANY_DBA,
  COMPANY_LEGAL_NAME,
} from "@/lib/legal/beta-program-agreements";
import { firstNameForGreeting } from "@/lib/email/greeting-name";
import {
  emailCta,
  escHtml,
  renderEsiEmail,
  withEmailSocialText,
} from "@/lib/email/layout";
import { sendResendEmail } from "@/lib/email/resend";

export type BetaAgreementEmailInput = {
  to: string;
  name?: string | null;
  /** Optional invite code mentioned in the email */
  inviteCode?: string | null;
};

export async function sendBetaAgreementEmail(input: BetaAgreementEmailInput) {
  const url = absoluteLegalUrl(BETA_AGREEMENT.href, env.NEXT_PUBLIC_APP_URL);
  const name = firstNameForGreeting(input.name, input.to);
  const codeLine = input.inviteCode?.trim()
    ? `\nYour invite code: ${input.inviteCode.trim()}\n`
    : "";

  const text = withEmailSocialText(`${BETA_AGREEMENT.title}

Hi ${name},

Welcome to the ${COMPANY_DBA} paid beta. Please read and keep this agreement.

${BETA_AGREEMENT.summary}
${codeLine}
Full agreement: ${url}

Key points:
- Everything non-public about the product is Confidential Information and may be a trade secret.
- Do not publish deep demos, invite codes, or internal metrics without written approval.
- Feedback you send is assigned to ${COMPANY_LEGAL_NAME}.
- Obligations last 5 years after access ends (longer for trade secrets).

By using the beta after receiving this email, you accept the agreement.

${COMPANY_DBA} · ${COMPANY_LEGAL_NAME}
admin@tryesi.com`);

  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(name)},</p>
  <p style="margin:0 0 16px;">Welcome to the ${escHtml(COMPANY_DBA)} paid beta. Please read and keep this agreement — it protects confidential product information and trade secrets.</p>
  <p style="margin:0 0 16px;">${escHtml(BETA_AGREEMENT.summary)}</p>
  ${
    input.inviteCode?.trim()
      ? `<p style="margin:0 0 16px;font-size:18px;font-weight:600;letter-spacing:0.04em;color:#ffffff;">Invite code: ${escHtml(input.inviteCode.trim())}</p>`
      : ""
  }
  <p style="margin:0 0 16px;">${emailCta(url, "Read full agreement →")}</p>
  <p style="margin:0 0 8px;"><strong>Key points</strong></p>
  <ul style="margin:0 0 16px;padding-left:20px;">
    <li style="margin:0 0 4px;">Non-public product details are Confidential Information and may be trade secrets.</li>
    <li style="margin:0 0 4px;">Do not publish deep demos, invite codes, or internal metrics without written approval.</li>
    <li style="margin:0 0 4px;">Feedback you send is assigned to ${escHtml(COMPANY_LEGAL_NAME)}.</li>
    <li style="margin:0 0 4px;">Obligations last 5 years after access ends (longer for trade secrets).</li>
  </ul>
  <p style="margin:0;font-size:14px;color:#9a9a9a;">By using the beta after receiving this email, you accept the agreement.</p>
  <p style="margin:16px 0 0;font-size:13px;color:#9a9a9a;">${escHtml(COMPANY_DBA)} · ${escHtml(COMPANY_LEGAL_NAME)} · <a href="mailto:admin@tryesi.com" style="color:#bdbdbd;">admin@tryesi.com</a></p>`;

  const html = renderEsiEmail({
    eyebrow: `${COMPANY_DBA} · Legal`,
    title: BETA_AGREEMENT.title,
    bodyHtml,
  });

  return sendResendEmail({
    to: [input.to],
    subject: BETA_AGREEMENT.emailSubject,
    html,
    text,
    replyTo: "admin@tryesi.com",
  });
}
