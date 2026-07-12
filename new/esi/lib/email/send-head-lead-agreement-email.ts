import { env } from "@/config/env";
import {
  absoluteLegalUrl,
  BETA_AGREEMENT,
  COMPANY_DBA,
  COMPANY_LEGAL_NAME,
  HEAD_LEAD_AGREEMENT,
} from "@/lib/legal/beta-program-agreements";
import { firstNameForGreeting } from "@/lib/email/greeting-name";
import {
  emailCta,
  escHtml,
  renderEsiEmail,
  withEmailSocialText,
} from "@/lib/email/layout";
import { sendResendEmail } from "@/lib/email/resend";

export type HeadLeadAgreementEmailInput = {
  to: string;
  name: string;
  cohortId?: string | null;
  payoutPolicy?: "as_you_go" | "pod_complete" | string | null;
  /** When set, mention how many invite codes were seeded for this lead. */
  codesSeeded?: number | null;
};

export async function sendHeadLeadAgreementEmail(input: HeadLeadAgreementEmailInput) {
  const contractUrl = absoluteLegalUrl(HEAD_LEAD_AGREEMENT.href, env.NEXT_PUBLIC_APP_URL);
  const betaUrl = absoluteLegalUrl(BETA_AGREEMENT.href, env.NEXT_PUBLIC_APP_URL);
  const portalUrl = `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/lead`;
  const name = firstNameForGreeting(input.name, input.to);
  const cohort = input.cohortId?.trim();
  const policy =
    input.payoutPolicy === "pod_complete"
      ? "Pod complete — hold until 100 recruits"
      : input.payoutPolicy === "as_you_go"
        ? "As you go — pay each month accrued"
        : null;
  const codesLine =
    typeof input.codesSeeded === "number" && input.codesSeeded > 0
      ? `\nInvite codes ready: ${input.codesSeeded} (sent in a separate email / available from admin).`
      : "";

  const text = withEmailSocialText(`${HEAD_LEAD_AGREEMENT.title}

Hi ${name},

We are glad to have you on board as a Head Beta Lead for ${COMPANY_DBA} (${COMPANY_LEGAL_NAME}).

Please read and keep your contract. Continuing as a Lead after this email constitutes acceptance.

${HEAD_LEAD_AGREEMENT.summary}

Full Head Lead contract: ${contractUrl}
Beta Program Agreement (also applies): ${betaUrl}
Lead portal: ${portalUrl}
${cohort ? `\nYour cohort: ${cohort}` : ""}${policy ? `\nPayout policy: ${policy}` : ""}${codesLine}

Key terms:
- Independent contractor (not an employee). You handle your own taxes.
- $2.50/mo per active paying member attributed to your invite codes. One-level only — no MLM.
- All non-public product, roster, invite codes, and metrics are confidential trade secrets. Do not disclose.
- Work product and Feedback for the program are assigned to ${COMPANY_LEGAL_NAME}.
- Either party: 7 days notice. Immediate termination for fraud, harassment, or material breach.

Reply to this email if you have questions before you start.

${COMPANY_DBA} · ${COMPANY_LEGAL_NAME}
admin@tryesi.com`);

  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(name)},</p>
  <p style="margin:0 0 16px;">We are glad to have you as a Head Beta Lead for ${escHtml(COMPANY_DBA)} (${escHtml(COMPANY_LEGAL_NAME)}). Please read and keep your contract. Continuing as a Lead after this email constitutes acceptance.</p>
  <p style="margin:0 0 16px;">${escHtml(HEAD_LEAD_AGREEMENT.summary)}</p>
  ${
    cohort || policy || (typeof input.codesSeeded === "number" && input.codesSeeded > 0)
      ? `<p style="margin:0 0 16px;">${cohort ? `<strong>Cohort:</strong> ${escHtml(cohort)}` : ""}${cohort && policy ? "<br/>" : ""}${policy ? `<strong>Payout policy:</strong> ${escHtml(policy)}` : ""}${
          typeof input.codesSeeded === "number" && input.codesSeeded > 0
            ? `${cohort || policy ? "<br/>" : ""}<strong>Invite codes:</strong> ${input.codesSeeded} seeded for your pod`
            : ""
        }</p>`
      : ""
  }
  <p style="margin:0 0 16px;">${emailCta(contractUrl, "Read Head Lead contract →")}</p>
  <p style="margin:0 0 16px;font-size:14px;color:#9a9a9a;">
    Also required: <a href="${escHtml(betaUrl)}" style="color:#bdbdbd;">${escHtml(BETA_AGREEMENT.title)}</a><br/>
    Portal: <a href="${escHtml(portalUrl)}" style="color:#bdbdbd;">${escHtml(portalUrl)}</a>
  </p>
  <p style="margin:0 0 8px;"><strong>Key terms</strong></p>
  <ul style="margin:0 0 16px;padding-left:20px;">
    <li style="margin:0 0 4px;">Independent contractor — not an employee. You handle your own taxes.</li>
    <li style="margin:0 0 4px;">$2.50/mo per active attributed paying member. One-level only — no MLM.</li>
    <li style="margin:0 0 4px;">Product, roster, invite codes, and metrics are confidential trade secrets. Do not disclose.</li>
    <li style="margin:0 0 4px;">Work product and Feedback for the program are assigned to ${escHtml(COMPANY_LEGAL_NAME)}.</li>
    <li style="margin:0 0 4px;">7 days notice to end; immediate termination for fraud, harassment, or material breach.</li>
  </ul>
  <p style="margin:0;font-size:14px;color:#9a9a9a;">Reply to this email if you have questions before you start.</p>
  <p style="margin:16px 0 0;font-size:13px;color:#9a9a9a;">${escHtml(COMPANY_DBA)} · ${escHtml(COMPANY_LEGAL_NAME)} · <a href="mailto:admin@tryesi.com" style="color:#bdbdbd;">admin@tryesi.com</a></p>`;

  const html = renderEsiEmail({
    eyebrow: `${COMPANY_DBA} · Head Lead · Contract`,
    title: "You're on board",
    bodyHtml,
  });

  return sendResendEmail({
    to: [input.to],
    subject: HEAD_LEAD_AGREEMENT.emailSubject,
    html,
    text,
    replyTo: "admin@tryesi.com",
  });
}
