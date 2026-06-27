"use client";

import Link from "next/link";
import { pricingTiers, type PricingTierId } from "@/lib/pricing/tiers";
import { buildWaitlistPath } from "@/lib/pricing/waitlist-content";
import { WaitlistForm } from "@/components/pricing/WaitlistForm";

type WaitlistModalProps = {
  tierId: PricingTierId;
  onClose: () => void;
  onSuccess: () => void;
};

/** @deprecated Prefer navigating to `/waitlist` — kept for legacy embeds. */
export function WaitlistModal({ tierId, onClose, onSuccess }: WaitlistModalProps) {
  const tier = pricingTiers[tierId];

  return (
    <div className="esi-pricing-modal" role="dialog" aria-modal="true" aria-labelledby="waitlist-title">
      <button type="button" className="esi-pricing-modal__backdrop" aria-label="Close" onClick={onClose} />
      <div className="esi-pricing-modal__panel">
        <button type="button" className="esi-pricing-modal__close" onClick={onClose} aria-label="Close">
          ×
        </button>
        <h2 id="waitlist-title" className="esi-pricing-modal__title">
          Join the waitlist
        </h2>
        <p className="esi-pricing-modal__lede">
          <strong>{tier.label}</strong> is coming soon.{" "}
          <Link href={buildWaitlistPath(tierId)}>Read what we&apos;re building</Link> or leave your email
          below.
        </p>
        <WaitlistForm tierId={tierId} compact onSuccess={onSuccess} />
      </div>
    </div>
  );
}
