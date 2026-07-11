import { buildCheckoutPath } from "@/lib/pricing/tiers";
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

/** Always production checkout — never preview / localhost hosts in invite emails. */
function checkoutUrl(inviteCode: string): string {
  const base = ESI_EMAIL.siteUrl.replace(/\/$/, "");
  const path = buildCheckoutPath({ invite: inviteCode });
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

function buildHtml(input: BetaInviteEmailInput): string {
  const checkout = checkoutUrl(input.inviteCode);
  const agreement = `${ESI_EMAIL.siteUrl.replace(/\/$/, "")}/legal/beta-agreement`;

  const bodyHtml = `
  <p style="margin:0 0 16px;">You've been accepted into the Esi Beta. Use your personal invite code to activate Pro access.</p>
  <p style="margin:24px 0;font-size:22px;font-weight:600;letter-spacing:0.06em;color:#ffffff;">${escHtml(input.inviteCode)}</p>
  <p style="margin:0 0 16px;">${emailCta(checkout, "Begin checkout →")}</p>
  <p style="margin:0;font-size:14px;color:#9a9a9a;">Also read the <a href="${escHtml(agreement)}" style="color:#bdbdbd;">Beta Program Agreement</a> (a copy is emailed separately).</p>`;

  return renderEsiEmail({
    eyebrow: "Esi · Beta",
    title: "You're in.",
    bodyHtml,
  });
}

function buildText(input: BetaInviteEmailInput): string {
  const checkout = checkoutUrl(input.inviteCode);
  const agreement = `${ESI_EMAIL.siteUrl.replace(/\/$/, "")}/legal/beta-agreement`;
  return withEmailSocialText(`You're in Esi Beta

You've been accepted into the Esi Beta program.

Your invite code: ${input.inviteCode}

Begin checkout: ${checkout}

Beta Program Agreement: ${agreement}

Esi`);
}

/** Send beta invite email via Resend HTTP API. */
export async function sendBetaInviteEmail(input: BetaInviteEmailInput): Promise<BetaInviteEmailResult> {
  return sendResendEmail({
    to: [input.to],
    subject: "You're in — your Esi beta invite code",
    html: buildHtml(input),
    text: buildText(input),
  });
}

export function isBetaEmailConfigured(): boolean {
  return isResendConfigured();
}
