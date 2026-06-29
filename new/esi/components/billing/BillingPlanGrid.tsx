"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PricingTiers } from "@/components/pricing/PricingTiers";
import { pricingCheckoutFootnote } from "@/lib/pricing/tiers";
import type { SubscriptionSummary } from "@/types/billing";

type BillingPlanGridProps = {
  subscription: SubscriptionSummary | null;
  checkoutSuccess?: boolean;
  initialInviteCode?: string;
};

export function BillingPlanGrid({
  subscription,
  checkoutSuccess = false,
  initialInviteCode = "",
}: BillingPlanGridProps) {
  const router = useRouter();
  const [activating, setActivating] = useState(checkoutSuccess && !subscription?.active);

  useEffect(() => {
    if (!checkoutSuccess || subscription?.active) {
      setActivating(false);
      return;
    }

    setActivating(true);
    let attempts = 0;
    const interval = window.setInterval(async () => {
      attempts += 1;
      try {
        const res = await fetch("/api/billing/status", { credentials: "include", cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { subscription?: SubscriptionSummary | null };
        if (data.subscription?.active) {
          setActivating(false);
          router.refresh();
          window.clearInterval(interval);
        }
      } catch {
        // keep polling briefly after Stripe redirect
      }
      if (attempts >= 15) window.clearInterval(interval);
    }, 2000);

    return () => window.clearInterval(interval);
  }, [checkoutSuccess, subscription?.active, router]);

  const proActive = Boolean(subscription?.active || checkoutSuccess);

  return (
    <div className="esi-billing-page esi-pricing-layout esi-pricing-layout--billing">
      <PricingTiers
        isLoggedIn
        variant="billing"
        billing={{
          subscription,
          checkoutSuccess,
          initialInviteCode,
          proActive,
          activating,
        }}
      />
      {!proActive ? (
        <p className="esi-pricing__billing-footnote">{pricingCheckoutFootnote}</p>
      ) : null}
    </div>
  );
}
