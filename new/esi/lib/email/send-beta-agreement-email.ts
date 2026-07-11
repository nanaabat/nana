import { env } from "@/config/env";
import {
  absoluteLegalUrl,
  BETA_AGREEMENT,
  COMPANY_DBA,
  COMPANY_LEGAL_NAME,
  HEAD_LEAD_AGREEMENT,
} from "@/lib/legal/beta-program-agreements";
import { sendResendEmail } from "@/lib/email/resend";

function esc(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export type BetaAgreementEmailInput = {
  to: string;
  name?: string | null;
  /** Optional invite code mentioned in the email */
  inviteCode?: string | null;
};

export async function sendBetaAgreementEmail(input: BetaAgreementEmailInput) {
  const url = absoluteLegalUrl(BETA_AGREEMENT.href, env.NEXT_PUBLIC_APP_URL);
  const name = input.name?.trim() || "there";
  const codeLine = input.inviteCode?.trim()
    ? `\nYour invite code: ${input.inviteCode.trim()}\n`
    : "";

  const text = `${BETA_AGREEMENT.title}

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
admin@tryesi.com
`;

  const html = `<!DOCTYPE html>
<html><body style="font-family: Georgia, 'Times New Roman', serif; line-height: 1.6; max-width: 640px; margin: 0 auto; padding: 28px 24px; color: #1a1a1a;">
  <p style="font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; color: #666;">${esc(COMPANY_DBA)} · Legal</p>
  <h1 style="font-size: 26px; font-weight: 500; margin: 0 0 12px;">${esc(BETA_AGREEMENT.title)}</h1>
  <p>Hi ${esc(name)},</p>
  <p>Welcome to the ${esc(COMPANY_DBA)} paid beta. Please read and keep this agreement — it protects confidential product information and trade secrets.</p>
  <p>${esc(BETA_AGREEMENT.summary)}</p>
  ${
    input.inviteCode?.trim()
      ? `<p style="font-size: 18px; font-weight: 600; letter-spacing: 0.04em;">Invite code: ${esc(input.inviteCode.trim())}</p>`
      : ""
  }
  <p><a href="${url}" style="display:inline-block;background:#1a1a1a;color:#fff;text-decoration:none;padding:12px 20px;border-radius:999px;">Read full agreement →</a></p>
  <p><strong>Key points</strong></p>
  <ul>
    <li>Non-public product details are Confidential Information and may be trade secrets.</li>
    <li>Do not publish deep demos, invite codes, or internal metrics without written approval.</li>
    <li>Feedback you send is assigned to ${esc(COMPANY_LEGAL_NAME)}.</li>
    <li>Obligations last 5 years after access ends (longer for trade secrets).</li>
  </ul>
  <p style="font-size: 14px; color: #555;">By using the beta after receiving this email, you accept the agreement.</p>
  <p style="font-size: 13px; color: #888; margin-top: 32px;">${esc(COMPANY_DBA)} · ${esc(COMPANY_LEGAL_NAME)} · <a href="mailto:admin@tryesi.com">admin@tryesi.com</a></p>
</body></html>`;

  return sendResendEmail({
    to: [input.to],
    subject: BETA_AGREEMENT.emailSubject,
    html,
    text,
    replyTo: "admin@tryesi.com",
  });
}
