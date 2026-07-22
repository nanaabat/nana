import { buildCheckoutPath } from "@/lib/pricing/tiers";
import { isResendConfigured, sendResendEmail } from "@/lib/email/resend";
import {
  ESI_EMAIL,
  emailCta,
  escHtml,
  renderEsiEmail,
  withEmailSocialText,
} from "@/lib/email/layout";
import {
  getPlanInviteTier,
  type PlanInviteTierId,
} from "@/lib/billing/plan-invite-tiers";

export type PlanInviteEmailInput = {
  to: string;
  inviteCode: string;
  tierId: PlanInviteTierId;
  firstMonthFree?: boolean;
};

export type PlanInviteEmailResult =
  | { ok: true; id: string }
  | { ok: false; reason: "not_configured" | "send_failed"; detail?: string };

/** Always production checkout host in invite emails. */
function checkoutUrl(inviteCode: string, tierId: PlanInviteTierId): string {
  const base = ESI_EMAIL.siteUrl.replace(/\/$/, "");
  const path = buildCheckoutPath({
    product: tierId,
    invite: inviteCode,
  });
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

function buildHtml(input: PlanInviteEmailInput): string {
  const tier = getPlanInviteTier(input.tierId);
  const checkout = checkoutUrl(input.inviteCode, input.tierId);
  const firstFree = Boolean(input.firstMonthFree);

  const offerLine = firstFree
    ? `You are invited to Esi ${escHtml(tier.label)}. Your first month is free; after that $${tier.monthlyUsd}/mo flat. Card required at checkout.`
    : `You are invited to Esi ${escHtml(tier.label)} ($${tier.monthlyUsd}/mo flat). Use your personal invite code to continue checkout.`;

  const bodyHtml = `
  <p style="margin:0 0 16px;">${offerLine}</p>
  <p style="margin:24px 0;font-size:22px;font-weight:600;letter-spacing:0.06em;color:#ffffff;">${escHtml(input.inviteCode)}</p>
  <p style="margin:0 0 16px;">${emailCta(checkout, "Begin checkout →")}</p>
  <p style="margin:0;font-size:14px;color:#9a9a9a;">This code is single-use. No code, no checkout for ${escHtml(tier.label)}.</p>`;

  return renderEsiEmail({
    eyebrow: `Esi · ${tier.label}`,
    title: firstFree ? "Your first-month-free invite" : "Your invite code",
    bodyHtml,
  });
}

function buildText(input: PlanInviteEmailInput): string {
  const tier = getPlanInviteTier(input.tierId);
  const checkout = checkoutUrl(input.inviteCode, input.tierId);
  const firstFree = Boolean(input.firstMonthFree);
  const offerLine = firstFree
    ? `You are invited to Esi ${tier.label}. Your first month is free; after that $${tier.monthlyUsd}/mo flat. Card required at checkout.`
    : `You are invited to Esi ${tier.label} ($${tier.monthlyUsd}/mo flat).`;

  return withEmailSocialText(`Your Esi ${tier.label} invite

${offerLine}

Your invite code: ${input.inviteCode}

Begin checkout: ${checkout}

This code is single-use. No code, no checkout for ${tier.label}.

Esi`);
}

export async function sendPlanInviteEmail(
  input: PlanInviteEmailInput
): Promise<PlanInviteEmailResult> {
  const tier = getPlanInviteTier(input.tierId);
  const firstFree = Boolean(input.firstMonthFree);
  return sendResendEmail({
    to: [input.to],
    subject: firstFree
      ? `Your Esi ${tier.label} invite (first month free)`
      : `Your Esi ${tier.label} invite code`,
    html: buildHtml(input),
    text: buildText(input),
  });
}

export function isPlanInviteEmailConfigured(): boolean {
  return isResendConfigured();
}
