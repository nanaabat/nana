"use client";

import { useState } from "react";
import Link from "next/link";
import type { SubscriptionSummary } from "@/types/billing";

type ProPlanActiveFootProps = {
  subscription: SubscriptionSummary | null;
  checkoutSuccess?: boolean;
  activating?: boolean;
};

export function ProPlanActiveFoot({
  subscription,
  checkoutSuccess,
  activating,
}: ProPlanActiveFootProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function openPortal() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/billing/portal", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not open billing portal");
        return;
      }
      if (data.url) window.location.href = data.url;
    } catch {
      setError("Network error — try again");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="esi-pricing__billing-foot">
      {activating || (checkoutSuccess && !subscription?.active) ? (
        <p className="esi-pricing__billing-notice esi-pricing__billing-notice--success">
          {activating
            ? "Payment received — Pro is activating. Studio unlocks in a moment."
            : "Payment received — Pro is active. Studio and Echo are unlocked."}
        </p>
      ) : null}

      {subscription?.active && subscription.current_period_end ? (
        <p className="esi-pricing__billing-meta">
          Renews {new Date(subscription.current_period_end).toLocaleDateString()}
        </p>
      ) : null}

      {checkoutSuccess ? (
        <Link href="/dashboard?echo=setup&checkout=success" className="esi-pricing__cta esi-pricing__cta--primary">
          Go to your dashboard — set up Echo
        </Link>
      ) : (
        <Link href="/studio" className="esi-pricing__cta esi-pricing__cta--primary">
          Open Studio
        </Link>
      )}
      <button
        type="button"
        className="esi-pricing__cta"
        onClick={openPortal}
        disabled={loading || activating}
      >
        Manage billing
      </button>

      {error ? <p className="esi-pricing__billing-error">{error}</p> : null}
    </div>
  );
}
