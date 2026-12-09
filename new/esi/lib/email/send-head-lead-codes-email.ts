import { env } from "@/config/env";
import { productReplyTo } from "@/lib/config/doud-domain-env";
import { resolveMarketingAppOrigin } from "@/lib/config/public-hosts";
import { firstNameForGreeting } from "@/lib/email/greeting-name";
import {
  emailCta,
  escHtml,
  renderEsiEmail,
  withEmailSocialText,
} from "@/lib/email/layout";
import { sendResendEmail } from "@/lib/email/resend";

export type HeadLeadCodesEmailInput = {
  to: string;
  name: string;
  cohortId: string;
  codes: string[];
};

/**
 * Email the lead their invite cohort + full code list.
 * Recruits check out at /checkout?invite=CODE (attribution via cohort_id).
 */
export async function sendHeadLeadCodesEmail(input: HeadLeadCodesEmailInput) {
  const portalUrl = `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/lead`;
  const checkoutBase = `${resolveMarketingAppOrigin(env.NEXT_PUBLIC_APP_URL)}/checkout?invite=`;
  const firstName = firstNameForGreeting(input.name, input.to);
  const cohort = input.cohortId.trim().toUpperCase();
  const codes = input.codes.map((c) => c.trim().toUpperCase()).filter(Boolean);
  const listText = codes.join("\n");

  const subject = `Your Head Lead invite codes · ${cohort}`;
  const text = withEmailSocialText(`Hi ${firstName},

Your Head Beta Lead cohort is ${cohort}. You have ${codes.length} single-use invite codes.

Share one code per recruit. They check out at:
${checkoutBase}YOUR-CODE

Lead portal: ${portalUrl}

Keep this list private. Do not post codes publicly.

Codes:
${listText}

Esi · ${productReplyTo()}`);

  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(firstName)},</p>
  <p style="margin:0 0 16px;">Your Head Beta Lead cohort is <strong>${escHtml(cohort)}</strong>. You have <strong>${codes.length}</strong> single-use invite codes.</p>
  <p style="margin:0 0 16px;">Share one code per recruit. They check out with <code>?invite=</code> on the checkout page.</p>
  <p style="margin:0 0 16px;">${emailCta(portalUrl, "Open lead portal →")}</p>
  <p style="margin:0 0 8px;font-size:14px;color:#6b6b6b;">Keep this list private. Full codes:</p>
  <pre style="margin:0;padding:12px;background:#f4f4f4;border-radius:10px;font-size:12px;line-height:1.5;overflow:auto;color:#1a1a1a;white-space:pre-wrap;">${escHtml(listText)}</pre>`;

  const html = renderEsiEmail({
    eyebrow: "Esi · Head Lead · Codes",
    title: `Cohort ${cohort}`,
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
