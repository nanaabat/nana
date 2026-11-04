"use client";

import Link from "next/link";
import { EsiLogoMark } from "@/components/brand/EsiLogo";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";
import { WaitlistForm } from "@/components/pricing/WaitlistForm";
import { WaitlistRollout } from "@/components/pricing/WaitlistRollout";
import {
  pricingTiers,
  tierPriceDisplay,
  type BillingCycle,
  type PricingTierId,
} from "@/lib/pricing/tiers";
import {
  normalizeWaitlistTierId,
  waitlistBetaBlock,
  waitlistContentForTier,
  waitlistPageCopy,
} from "@/lib/pricing/waitlist-content";

type WaitlistClientProps = {
  tierId?: PricingTierId | null;
  isLoggedIn: boolean;
  userEmail?: string | null;
};

export function WaitlistClient({ tierId, userEmail }: WaitlistClientProps) {
  const validTier = normalizeWaitlistTierId(tierId);
  const content = validTier ? waitlistContentForTier(validTier) : null;
  const tier = validTier ? pricingTiers[validTier] : null;
  const billingCycle: BillingCycle = "monthly";
  const codeHref =
    validTier === "teams-core" || validTier === "teams-beta-core" || validTier === "teams-premium"
      ? `/checkout?product=${validTier}`
      : waitlistBetaBlock.checkoutHref;

  if (!content || !tier || !validTier) return null;

  return (
    <div className="esi-checkout-page esi-waitlist-page">
      <section className="esi-checkout-split__summary" aria-label="Waitlist preview">
        <div className="esi-checkout-split__summary-inner">
          <div className="esi-checkout-split__topbar">
            <Link href="/pricing" className="esi-checkout-split__back" aria-label="Back to pricing">
              ←
            </Link>
            <EsiHomeLink className="esi-checkout-split__mark">
              <EsiLogoMark size={20} />
            </EsiHomeLink>
          </div>

          <p className="esi-checkout-split__kicker">{content.kicker}</p>
          <p className="esi-checkout-split__hero-total">
            <span className="esi-checkout-split__hero-amount esi-waitlist-page__hook">
              {content.hook}
            </span>
          </p>

          <WaitlistRollout visual={content.visual} tagline={content.tagline} />

          <div className="esi-checkout-split__product-card">
            <div className="esi-checkout-split__product-head">
              <div className="esi-checkout-split__product-brand">
                <EsiLogoMark size={18} />
                <span>Esi {content.kicker}</span>
              </div>
              <span className="esi-checkout-split__product-price">
                {tierPriceDisplay(tier, billingCycle)}
              </span>
            </div>
            <p className="esi-checkout-split__product-meta">{waitlistPageCopy.productMeta}</p>
          </div>

          <p className="esi-waitlist-page__beta">
            {waitlistBetaBlock.panelNote}{" "}
            <Link href={codeHref}>{waitlistBetaBlock.tryLabel} →</Link>
          </p>
        </div>
      </section>

      <section className="esi-checkout-split__payment" aria-label="Join waitlist">
        <div className="esi-checkout-split__payment-inner">
          <div className="esi-waitlist-page__perks">
            {content.perks.map((perk) => (
              <div key={perk} className="esi-waitlist-page__perk">
                <span className="esi-waitlist-page__perk-dot" aria-hidden />
                <span>{perk}</span>
              </div>
            ))}
          </div>

          <p className="esi-checkout-split__section-label">{waitlistPageCopy.waitlistSectionLabel}</p>
          <WaitlistForm
            tierId={validTier}
            userEmail={userEmail}
            ctaLabel={content.ctaLabel}
            legalNote={content.legalNote}
            variant="checkout"
          />

          <p className="esi-waitlist-page__beta-foot">
            {waitlistBetaBlock.panelNote}{" "}
            <Link href={codeHref}>{waitlistBetaBlock.tryLabel} →</Link>
            {" · "}
            <Link href={codeHref}>Have a code?</Link>
          </p>
        </div>
      </section>
    </div>
  );
}
