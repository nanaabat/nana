import { getApplicationNotifyRecipients } from "@/lib/billing/admin";
import { pricingTiers, type PricingTierId } from "@/lib/pricing/tiers";
import {
  isMarketingWaitlistTierId,
  marketingWaitlistTierLabel,
} from "@/lib/waitlist/marketing-tiers";
import { escHtml, renderEsiEmail } from "@/lib/email/layout";
import { sendResendEmail } from "@/lib/email/resend";

export type WaitlistNotifyInput = {
  email: string;
  tier: string;
};

export async function sendWaitlistNotify(input: WaitlistNotifyInput) {
  const to = getApplicationNotifyRecipients();
  if (!to.length) {
    return { ok: false as const, reason: "no_admins" as const };
  }

  const tierLabel = isMarketingWaitlistTierId(input.tier)
    ? marketingWaitlistTierLabel(input.tier)
    : (pricingTiers[input.tier as PricingTierId]?.label ?? input.tier);
  const subject = `Esi waitlist: ${tierLabel} (${input.email})`;

  const text = `New waitlist signup

Email: ${input.email}
Tier: ${tierLabel} (${input.tier})
`;

  const bodyHtml = `
  <p style="margin:0 0 12px;"><strong>Email:</strong> <a href="mailto:${escHtml(input.email)}" style="color:#155eef;">${escHtml(input.email)}</a></p>
  <p style="margin:0;"><strong>Tier:</strong> ${escHtml(tierLabel)}</p>`;

  const html = renderEsiEmail({
    eyebrow: "Esi · Waitlist",
    title: "New waitlist signup",
    bodyHtml,
    includeSocial: false,
  });

  return sendResendEmail({
    to,
    subject,
    html,
    text,
    replyTo: "admin@tryesi.com",
  });
}
