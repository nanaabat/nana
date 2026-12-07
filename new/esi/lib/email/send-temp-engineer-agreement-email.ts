import { env } from "@/config/env";
import { productReplyTo } from "@/lib/config/doud-domain-env";
import { resolveMarketingAppOrigin } from "@/lib/config/public-hosts";
import {
  COMPANY_DBA,
  COMPANY_LEGAL_NAME,
  TEMP_ENGINEER_AGREEMENT,
} from "@/lib/legal/beta-program-agreements";
import { firstNameForGreeting } from "@/lib/email/greeting-name";
import {
  emailCta,
  escHtml,
  renderEsiEmail,
  withEmailSocialText,
} from "@/lib/email/layout";
import { sendResendEmail } from "@/lib/email/resend";

export function tempEngineerSignUrl(token: string): string {
  const base = resolveMarketingAppOrigin(env.NEXT_PUBLIC_APP_URL);
  return `${base}/legal/temporary-engineer-sign?token=${encodeURIComponent(token)}`;
}

export type TempEngineerAgreementEmailInput = {
  to: string;
  name: string;
  signUrl: string;
  accessEndAt?: string | null;
  systemsInScope?: string | null;
};

export async function sendTempEngineerAgreementEmail(input: TempEngineerAgreementEmailInput) {
  const name = firstNameForGreeting(input.name, input.to);
  const portalUrl = `${resolveMarketingAppOrigin(env.NEXT_PUBLIC_APP_URL)}/engineer`;
  const endLine = input.accessEndAt
    ? `\nAccess end (unless terminated earlier): ${input.accessEndAt}`
    : "";
  const systems = input.systemsInScope?.trim() || "GitHub and documents as authorized";

  const text = withEmailSocialText(`${TEMP_ENGINEER_AGREEMENT.title}

Hi ${name},

${COMPANY_DBA} (${COMPANY_LEGAL_NAME}) invited you for temporary engineer access.

1. Sign in with this email: ${input.to}
2. Open your personal sign link and accept the agreement:
${input.signUrl}

After you sign, use the engineer portal (not Admin OS):
${portalUrl}

Systems in scope: ${systems}${endLine}

Key terms:
- Temporary, revocable access. No Admin OS.
- Keep product, code, and docs confidential.
- Work product and contributions belong to ${COMPANY_LEGAL_NAME}.

${COMPANY_DBA} · ${COMPANY_LEGAL_NAME}
${productReplyTo()}`);

  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(name)},</p>
  <p style="margin:0 0 16px;">${escHtml(COMPANY_DBA)} (${escHtml(COMPANY_LEGAL_NAME)}) invited you for <strong>temporary engineer access</strong>.</p>
  <p style="margin:0 0 16px;">${escHtml(TEMP_ENGINEER_AGREEMENT.summary)}</p>
  <ol style="margin:0 0 16px;padding-left:20px;">
    <li style="margin:0 0 4px;">Sign in with <strong>${escHtml(input.to)}</strong></li>
    <li style="margin:0 0 4px;">Accept the agreement on your personal sign page</li>
  </ol>
  <p style="margin:0 0 16px;">${emailCta(input.signUrl, "Sign agreement →")}</p>
  <p style="margin:0 0 8px;"><strong>Key terms</strong></p>
  <ul style="margin:0 0 16px;padding-left:20px;">
    <li style="margin:0 0 4px;">Temporary, revocable access. No Admin OS.</li>
    <li style="margin:0 0 4px;">Keep product, code, and docs confidential.</li>
    <li style="margin:0 0 4px;">Contributions belong to ${escHtml(COMPANY_LEGAL_NAME)}.</li>
    <li style="margin:0 0 4px;">Systems: ${escHtml(systems)}</li>
  </ul>
  <p style="margin:0;font-size:14px;color:#6b6b6b;">After signing: <a href="${escHtml(portalUrl)}" style="color:#155eef;">${escHtml(portalUrl)}</a></p>`;

  const html = renderEsiEmail({
    eyebrow: `${COMPANY_DBA} · Temporary engineer`,
    title: "Sign your access agreement",
    bodyHtml,
  });

  return sendResendEmail({
    to: [input.to],
    subject: TEMP_ENGINEER_AGREEMENT.emailSubject,
    html,
    text,
    replyTo: productReplyTo(),
  });
}
