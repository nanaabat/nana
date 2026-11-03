"use client";

import { useState } from "react";
import Link from "next/link";
import { DOOD_NAME } from "@/lib/ooo/dood";
import type { SubscriptionSummary } from "@/types/billing";
import { GOS_CLI_SETUP_PATH } from "@/lib/constants/gos";

type ProPlanActiveFootProps = {
  subscription: SubscriptionSummary | null;
  checkoutSuccess?: boolean;
  activating?: boolean;
  timedOut?: boolean;
  /** When set (e.g. gos), post-pay CTAs prefer GOS next steps over Echo. */
  product?: string;
};

export function ProPlanActiveFoot({
  subscription,
  checkoutSuccess,
  activating,
  timedOut,
  product = "",
}: ProPlanActiveFootProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isGos =
    product === "gos" ||
    product === "teams-core" ||
    product === "teams-beta-core" ||
    product === "teams-premium";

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
      setError("Network error try again");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="esi-pricing__billing-foot">
      {activating || (checkoutSuccess && !subscription?.active) ? (
        <p className="esi-pricing__billing-notice esi-pricing__billing-notice--success">
          {activating
            ? isGos
              ? "Payment received. GOS is activating. Seal unlocks in a moment."
              : `Payment received Pro is activating. Studio and ${DOOD_NAME} unlock in a moment.`
            : timedOut
              ? "Still confirming payment. Refresh this page or open workspace in a minute."
              : isGos
                ? "Payment received. GOS is active. Seal, store, and restore are unlocked."
                : `Payment received Pro is active. Studio and ${DOOD_NAME} are unlocked.`}
        </p>
      ) : null}

      {subscription?.active && subscription.current_period_end ? (
        <p className="esi-pricing__billing-meta">
          Renews {new Date(subscription.current_period_end).toLocaleDateString()}
        </p>
      ) : null}

      {isGos ? (
        <>
          <Link href="/workspace" className="esi-pricing__cta esi-pricing__cta--primary">
            Open workspace
          </Link>
          <Link href={GOS_CLI_SETUP_PATH} className="esi-pricing__cta">
            Set up GOS CLI
          </Link>
          <Link href="/download/desktop" className="esi-pricing__cta">
            Download Desktop
          </Link>
        </>
      ) : checkoutSuccess ? (
        <Link href="/echo?checkout=success" className="esi-pricing__cta esi-pricing__cta--primary">
          Set up {DOOD_NAME}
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
