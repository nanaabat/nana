import { buildCheckoutPath } from "@/lib/pricing/tiers";
import { productReplyTo } from "@/lib/config/doud-domain-env";
import { firstNameForGreeting } from "@/lib/email/greeting-name";
import {
  ESI_EMAIL,
  emailCta,
  escHtml,
  renderEsiEmail,
  withEmailSocialText,
} from "@/lib/email/layout";
import { isResendConfigured, sendResendEmail } from "@/lib/email/resend";

export type HeadLeadRecruitInviteInput = {
  to: string;
  inviteCode: string;
  cohortId: string;
  leadName: string;
  recruitName?: string | null;
};

function checkoutUrl(inviteCode: string): string {
  const base = ESI_EMAIL.siteUrl.replace(/\/$/, "");
  const path = buildCheckoutPath({ invite: inviteCode });
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

/** One invite code emailed to a recruit (from Head Lead portal trigger). */
export async function sendHeadLeadRecruitInviteEmail(input: HeadLeadRecruitInviteInput) {
  if (!isResendConfigured()) {
    return { ok: false as const, reason: "not_configured" as const };
  }

  const checkout = checkoutUrl(input.inviteCode);
  const recruit = firstNameForGreeting(input.recruitName ?? "", input.to);
  const lead = firstNameForGreeting(input.leadName, input.leadName);
  const subject = "Your Esi beta invite";

  const text = withEmailSocialText(`Hi ${recruit},

${lead} invited you to Esi paid beta.

Your invite code: ${input.inviteCode}

Begin checkout: ${checkout}

Esi`);

  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(recruit)},</p>
  <p style="margin:0 0 16px;"><strong>${escHtml(lead)}</strong> invited you to Esi paid beta.</p>
  <p style="margin:24px 0;font-size:22px;font-weight:600;letter-spacing:0.06em;color:#0a0a0a;">${escHtml(input.inviteCode)}</p>
  <p style="margin:0;">${emailCta(checkout, "Begin checkout →")}</p>`;

  const html = renderEsiEmail({
    eyebrow: "Esi · Beta invite",
    title: "You're invited",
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
