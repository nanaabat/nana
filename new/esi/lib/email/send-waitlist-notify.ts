import { getApplicationNotifyRecipients } from "@/lib/billing/admin";
import { productReplyTo } from "@/lib/config/doud-domain-env";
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
  social?: string;
  years?: 1 | 2 | 3;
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

  const extra = [
    input.social ? `Social: ${input.social}` : "",
    input.years ? `Slot: ${input.years} year${input.years === 1 ? "" : "s"} out` : "",
  ]
    .filter(Boolean)
    .join("\n");
  const text = `New waitlist signup

Email: ${input.email}
Tier: ${tierLabel} (${input.tier})
${extra}
`;

  const bodyHtml = `
  <p style="margin:0 0 12px;"><strong>Email:</strong> <a href="mailto:${escHtml(input.email)}" style="color:#155eef;">${escHtml(input.email)}</a></p>
  <p style="margin:0;"><strong>Tier:</strong> ${escHtml(tierLabel)}</p>
  ${input.social ? `<p style="margin:12px 0 0;"><strong>Social:</strong> ${escHtml(input.social)}</p>` : ""}
  ${input.years ? `<p style="margin:12px 0 0;"><strong>Slot:</strong> ${input.years} year${input.years === 1 ? "" : "s"} out</p>` : ""}`;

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
    replyTo: productReplyTo(),
  });
}
