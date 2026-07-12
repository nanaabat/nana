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
  codesSeeded?: number | null;
  /** Signing link for payment agreement / contract (before provision). */
  signUrl?: string | null;
  /** Agreed monthly cents per managed tester (admin-set). */
  payCentsPerRecruit?: number | null;
};

function payLines(payCents: number | null | undefined) {
  if (!payCents || payCents <= 0) {
    return {
      text: "- Pay: the monthly rate per managed tester stated in your signed agreement.",
      html: `<li style="margin:0 0 4px;">Pay: the monthly rate per managed tester in your signed agreement.</li>`,
      summary: null as string | null,
    };
  }
  const dollars = (payCents / 100).toFixed(2);
  const ten = ((payCents * 10) / 100).toFixed(2);
  return {
    text: `- Pay: $${dollars} / month per tester you recruit and manage. Example: 10 testers → $${ten} / month.`,
    html: `<li style="margin:0 0 4px;">Pay: <strong>$${escHtml(dollars)}</strong> / month per tester you recruit and manage. Example: 10 testers → <strong>$${escHtml(ten)}</strong> / month.</li>`,
    summary: `$${dollars} / month per managed tester (e.g. 10 → $${ten}/mo)`,
  };
}

export async function sendHeadLeadAgreementEmail(input: HeadLeadAgreementEmailInput) {
  const contractUrl = absoluteLegalUrl(HEAD_LEAD_AGREEMENT.href, env.NEXT_PUBLIC_APP_URL);
  const betaUrl = absoluteLegalUrl(BETA_AGREEMENT.href, env.NEXT_PUBLIC_APP_URL);
  const portalUrl = `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/lead`;
  const signUrl = input.signUrl?.trim() || null;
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
      ? `\nInvite pool ready: ${input.codesSeeded} codes. Send them one at a time from the lead portal.`
      : "";
  const pay = payLines(input.payCentsPerRecruit);

  const signBlock = signUrl
    ? `\nSign the payment agreement / contract (required before we provision):\n${signUrl}\n`
    : `\nRead the contract: ${contractUrl}\n`;

  const text = withEmailSocialText(`${HEAD_LEAD_AGREEMENT.title}

Hi ${name},

Please review and sign the Head Beta Lead payment agreement / contract for ${COMPANY_DBA} (${COMPANY_LEGAL_NAME}).
${signBlock}
${HEAD_LEAD_AGREEMENT.summary}
${pay.summary ? `\nAgreed pay: ${pay.summary}\n` : ""}
Full contract text: ${contractUrl}
Also required: ${betaUrl}
${cohort ? `\nYour cohort (after provision): ${cohort}` : ""}${policy ? `\nPayout policy: ${policy}` : ""}${codesLine}
Lead portal (after you sign + we provision): ${portalUrl}

Key terms:
- Independent contractor — not an employee. You handle your own taxes.
${pay.text}
- Product, roster, invite codes, and metrics are confidential.
- Either party: 7 days notice. Immediate termination for fraud, harassment, or material breach.

${COMPANY_DBA} · ${COMPANY_LEGAL_NAME}
admin@tryesi.com`);

  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(name)},</p>
  <p style="margin:0 0 16px;">Please review and sign the Head Beta Lead <strong>payment agreement / contract</strong> for ${escHtml(COMPANY_DBA)} (${escHtml(COMPANY_LEGAL_NAME)}).</p>
  <p style="margin:0 0 16px;">${escHtml(HEAD_LEAD_AGREEMENT.summary)}</p>
  ${
    pay.summary
      ? `<p style="margin:0 0 16px;"><strong>Agreed pay:</strong> ${escHtml(pay.summary)}</p>`
      : ""
  }
  ${
    signUrl
      ? `<p style="margin:0 0 16px;">${emailCta(signUrl, "Sign payment agreement →")}</p>`
      : `<p style="margin:0 0 16px;">${emailCta(contractUrl, "Read Head Lead contract →")}</p>`
  }
  <p style="margin:0 0 16px;font-size:14px;color:#9a9a9a;">
    Full text: <a href="${escHtml(contractUrl)}" style="color:#bdbdbd;">${escHtml(HEAD_LEAD_AGREEMENT.title)}</a><br/>
    Also required: <a href="${escHtml(betaUrl)}" style="color:#bdbdbd;">${escHtml(BETA_AGREEMENT.title)}</a>
  </p>
  ${
    cohort || policy || (typeof input.codesSeeded === "number" && input.codesSeeded > 0)
      ? `<p style="margin:0 0 16px;">${cohort ? `<strong>Cohort:</strong> ${escHtml(cohort)}` : ""}${cohort && policy ? "<br/>" : ""}${policy ? `<strong>Payout policy:</strong> ${escHtml(policy)}` : ""}${
          typeof input.codesSeeded === "number" && input.codesSeeded > 0
            ? `${cohort || policy ? "<br/>" : ""}<strong>Invite pool:</strong> ${input.codesSeeded}`
            : ""
        }</p>`
      : ""
  }
  <p style="margin:0 0 8px;"><strong>Key terms</strong></p>
  <ul style="margin:0 0 16px;padding-left:20px;">
    <li style="margin:0 0 4px;">Independent contractor — not an employee.</li>
    ${pay.html}
    <li style="margin:0 0 4px;">Product, roster, invite codes, and metrics are confidential.</li>
    <li style="margin:0 0 4px;">7 days notice; immediate termination for material breach.</li>
  </ul>
  <p style="margin:0;font-size:14px;color:#9a9a9a;">Portal after you sign and we provision: <a href="${escHtml(portalUrl)}" style="color:#bdbdbd;">${escHtml(portalUrl)}</a></p>`;

  const html = renderEsiEmail({
    eyebrow: `${COMPANY_DBA} · Head Lead · Contract`,
    title: signUrl ? "Sign your payment agreement" : "You're on board",
    bodyHtml,
  });

  return sendResendEmail({
    to: [input.to],
    subject: signUrl
      ? "Esi Head Beta Lead — sign payment agreement"
      : HEAD_LEAD_AGREEMENT.emailSubject,
    html,
    text,
    replyTo: "admin@tryesi.com",
  });
}
