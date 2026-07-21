import { buildCheckoutPath } from "@/lib/pricing/tiers";
import { PRO_BETA_MONTHLY_USD } from "@/lib/pricing/individual-plans";
import { isResendConfigured, sendResendEmail } from "@/lib/email/resend";
import {
  ESI_EMAIL,
  emailCta,
  escHtml,
  renderEsiEmail,
  withEmailSocialText,
} from "@/lib/email/layout";

export type BetaInviteEmailInput = {
  to: string;
  inviteCode: string;
};

export type BetaInviteEmailResult =
  | { ok: true; id: string }
  | { ok: false; reason: "not_configured" | "send_failed"; detail?: string };

/** Always production checkout: never preview / localhost hosts in invite emails. */
function checkoutUrl(inviteCode: string): string {
  const base = ESI_EMAIL.siteUrl.replace(/\/$/, "");
  const path = buildCheckoutPath({
    product: "pro-beta",
    invite: inviteCode,
  });
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

function buildHtml(input: BetaInviteEmailInput): string {
  const checkout = checkoutUrl(input.inviteCode);

  const bodyHtml = `
  <p style="margin:0 0 16px;">You've been accepted into the Esi Beta. Use your personal invite code to activate Pro Beta ($${PRO_BETA_MONTHLY_USD}/mo flat).</p>
  <p style="margin:24px 0;font-size:22px;font-weight:600;letter-spacing:0.06em;color:#ffffff;">${escHtml(input.inviteCode)}</p>
  <p style="margin:0 0 16px;">${emailCta(checkout, "Begin Pro Beta checkout →")}</p>
  <p style="margin:0;font-size:14px;color:#9a9a9a;">You already signed the Beta Program Agreement. Your acceptance is on file.</p>`;

  return renderEsiEmail({
    eyebrow: "Esi · Pro Beta",
    title: "You're in.",
    bodyHtml,
  });
}

function buildText(input: BetaInviteEmailInput): string {
  const checkout = checkoutUrl(input.inviteCode);
  return withEmailSocialText(`You're in Esi Pro Beta

You've been accepted into the Esi Beta program.

Your invite code: ${input.inviteCode}

Pro Beta is $${PRO_BETA_MONTHLY_USD}/mo flat.

Begin checkout: ${checkout}

You already signed the Beta Program Agreement. Your acceptance is on file.

Esi`);
}

/** Send beta invite email via Resend HTTP API. */
export async function sendBetaInviteEmail(input: BetaInviteEmailInput): Promise<BetaInviteEmailResult> {
  return sendResendEmail({
    to: [input.to],
    subject: `You're in: your Esi Pro Beta invite ($${PRO_BETA_MONTHLY_USD}/mo)`,
    html: buildHtml(input),
    text: buildText(input),
  });
}

export function isBetaEmailConfigured(): boolean {
  return isResendConfigured();
}
