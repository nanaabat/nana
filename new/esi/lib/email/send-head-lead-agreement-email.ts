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

export type HeadLeadAgreementEmailInput = {
  to: string;
  name: string;
  cohortId?: string | null;
  payoutPolicy?: "as_you_go" | "pod_complete" | string | null;
};

export async function sendHeadLeadAgreementEmail(input: HeadLeadAgreementEmailInput) {
  const contractUrl = absoluteLegalUrl(HEAD_LEAD_AGREEMENT.href, env.NEXT_PUBLIC_APP_URL);
  const betaUrl = absoluteLegalUrl(BETA_AGREEMENT.href, env.NEXT_PUBLIC_APP_URL);
  const portalUrl = `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/lead`;
  const name = input.name.trim() || "there";
  const cohort = input.cohortId?.trim();
  const policy =
    input.payoutPolicy === "pod_complete"
      ? "Pod complete — hold until 100 recruits"
      : input.payoutPolicy === "as_you_go"
        ? "As you go — pay each month accrued"
        : null;

  const text = `${HEAD_LEAD_AGREEMENT.title}

Hi ${name},

We are glad to have you on board as a Head Beta Lead for ${COMPANY_DBA} (${COMPANY_LEGAL_NAME}).

Please read and keep your contract. Continuing as a Lead after this email constitutes acceptance.

${HEAD_LEAD_AGREEMENT.summary}

Full Head Lead contract: ${contractUrl}
Beta Program Agreement (also applies): ${betaUrl}
Lead portal: ${portalUrl}
${cohort ? `\nYour cohort: ${cohort}` : ""}${policy ? `\nPayout policy: ${policy}` : ""}

Key terms:
- Independent contractor (not an employee). You handle your own taxes.
- $2.50/mo per active paying member attributed to your invite codes. One-level only — no MLM.
- All non-public product, roster, invite codes, and metrics are confidential trade secrets. Do not disclose.
- Work product and Feedback for the program are assigned to ${COMPANY_LEGAL_NAME}.
- Either party: 7 days notice. Immediate termination for fraud, harassment, or material breach.

Reply to this email if you have questions before you start.

${COMPANY_DBA} · ${COMPANY_LEGAL_NAME}
admin@tryesi.com
`;

  const html = `<!DOCTYPE html>
<html><body style="font-family: Georgia, 'Times New Roman', serif; line-height: 1.6; max-width: 640px; margin: 0 auto; padding: 28px 24px; color: #1a1a1a;">
  <p style="font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; color: #666;">${esc(COMPANY_DBA)} · Head Lead · Contract</p>
  <h1 style="font-size: 26px; font-weight: 500; margin: 0 0 12px;">You're on board</h1>
  <p>Hi ${esc(name)},</p>
  <p>We are glad to have you as a Head Beta Lead for ${esc(COMPANY_DBA)} (${esc(COMPANY_LEGAL_NAME)}). Please read and keep your contract. Continuing as a Lead after this email constitutes acceptance.</p>
  <p>${esc(HEAD_LEAD_AGREEMENT.summary)}</p>
  ${
    cohort || policy
      ? `<p>${cohort ? `<strong>Cohort:</strong> ${esc(cohort)}` : ""}${cohort && policy ? "<br/>" : ""}${policy ? `<strong>Payout policy:</strong> ${esc(policy)}` : ""}</p>`
      : ""
  }
  <p>
    <a href="${contractUrl}" style="display:inline-block;background:#1a1a1a;color:#fff;text-decoration:none;padding:12px 20px;border-radius:999px;margin-right:8px;">Read Head Lead contract →</a>
  </p>
  <p style="font-size: 14px;">
    Also required: <a href="${betaUrl}">${esc(BETA_AGREEMENT.title)}</a><br/>
    Portal: <a href="${portalUrl}">${esc(portalUrl)}</a>
  </p>
  <p><strong>Key terms</strong></p>
  <ul>
    <li>Independent contractor — not an employee. You handle your own taxes.</li>
    <li>$2.50/mo per active attributed paying member. One-level only — no MLM.</li>
    <li>Product, roster, invite codes, and metrics are confidential trade secrets. Do not disclose.</li>
    <li>Work product and Feedback for the program are assigned to ${esc(COMPANY_LEGAL_NAME)}.</li>
    <li>7 days notice to end; immediate termination for fraud, harassment, or material breach.</li>
  </ul>
  <p style="font-size: 14px; color: #555;">Reply to this email if you have questions before you start.</p>
  <p style="font-size: 13px; color: #888; margin-top: 32px;">${esc(COMPANY_DBA)} · ${esc(COMPANY_LEGAL_NAME)} · <a href="mailto:admin@tryesi.com">admin@tryesi.com</a></p>
</body></html>`;

  return sendResendEmail({
    to: [input.to],
    subject: HEAD_LEAD_AGREEMENT.emailSubject,
    html,
    text,
    replyTo: "admin@tryesi.com",
  });
}
