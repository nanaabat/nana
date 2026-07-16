"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ProPlanActiveFoot } from "@/components/billing/ProPlanActiveFoot";
import { useSubscriptionActivation } from "@/hooks/useSubscriptionActivation";
import {
  buildCheckoutPath,
  checkoutPathForTier,
  pricingColumns,
  pricingPage,
  pricingTiers,
  tierPriceDisplay,
  tierPriceSubline,
  type BillingCycle,
  type PricingColumnId,
  type PricingTierId,
} from "@/lib/pricing/tiers";
import {
  buildWaitlistPath,
  CONTACT_SALES_GOS_PATH,
} from "@/lib/pricing/waitlist-content";
import type { SubscriptionSummary } from "@/types/billing";

type BillingPlanGridProps = {
  subscription: SubscriptionSummary | null;
  checkoutSuccess?: boolean;
  initialInviteCode?: string;
};

function CheckIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden className="esi-billing-panel__check">
      <path
        d="M3.5 8.2 L6.4 11 L12.5 4.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const COLUMN_BLURBS: Record<PricingColumnId, string> = {
  free: "Looking is free: account and /explore. Acting is paid.",
  individual: "Public Beta Test with GOS, then Pro and up for more vaults and collab.",
  teams: "More collaboration and private vaults when the studio is ready.",
  enterprise: "Custom GOS deployment, dedicated support, and security review.",
};

/** Lounge-style rail hints short channel descriptions under each plan tab. */
const COLUMN_RAIL_HINTS: Record<PricingColumnId, string> = {
  free: "Look only",
  individual: "GOS beta test",
  teams: "Studio seats",
  enterprise: "Custom GOS",
};

const TIER_BLURBS: Partial<Record<PricingTierId, string>> = {
  free: "Account + /explore. Looking is free.",
  "beta-test": "Public Beta Test: GOS included, pay monthly, no invite.",
  pro: "More private vaults & collab. Waitlist.",
  "pro-plus": "Higher limits & early connectors. Waitlist.",
  plus: "Expanded collaboration. Waitlist.",
  "teams-core": "Studio GOS, more collab & private vaults. Waitlist.",
  "teams-standard": "Shared vaults & team billing. Waitlist.",
  "teams-premium": "SSO, admin, priority. Waitlist.",
  enterprise: "Custom GOS. Contact sales.",
};

export function BillingPlanGrid({
  subscription,
  checkoutSuccess = false,
  initialInviteCode = "",
}: BillingPlanGridProps) {
  const router = useRouter();
  const { activating, active: activated, timedOut } = useSubscriptionActivation({
    checkoutSuccess,
    initiallyActive: Boolean(subscription?.active),
  });
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");
  const [columnId, setColumnId] = useState<PricingColumnId>(
    subscription?.active || activated ? "individual" : "free",
  );
  const [selected, setSelected] = useState<Record<PricingColumnId, PricingTierId>>({
    free: "free",
    individual: "beta-test",
    teams: "teams-core",
    enterprise: "enterprise",
  });

  useEffect(() => {
    if (subscription?.active || activated) {
      setColumnId("individual");
    }
  }, [subscription?.active, activated]);

  const proActive = Boolean(subscription?.active || activated || checkoutSuccess);
  const column = pricingColumns.find((c) => c.id === columnId)!;
  const tierId = selected[columnId];
  const tier = pricingTiers[tierId];
  const features = tier.features;
  const subline = tierPriceSubline(tier, billingCycle);
  const tierBlurb = TIER_BLURBS[tierId] ?? COLUMN_BLURBS[columnId];
  const isCurrentFree = !proActive && columnId === "free";
  const isActiveBeta = proActive && columnId === "individual" && tierId === "beta-test";
  const cycleLabel = billingCycle === "yearly" ? "Yearly (2 months free)" : "Monthly";

  const goToCheckout = useCallback(() => {
    router.push(
      buildCheckoutPath({
        cycle: billingCycle,
        invite: initialInviteCode.trim() || undefined,
      }),
    );
  }, [billingCycle, initialInviteCode, router]);

  const resolveCta = useMemo(() => {
    if (columnId === "free") {
      if (!proActive) return { label: "Current plan", disabled: true as const };
      return { href: "/dashboard", label: "Open portfolio", primary: false };
    }

    if (columnId === "individual" && tierId === "beta-test") {
      if (proActive) return null;
      const path =
        checkoutPathForTier("beta-test", billingCycle) ??
        buildCheckoutPath({
          cycle: billingCycle,
          invite: initialInviteCode.trim() || undefined,
        });
      return { href: path, label: "Join beta test", primary: true };
    }

    if (columnId === "enterprise") {
      return { href: CONTACT_SALES_GOS_PATH, label: "Contact sales for GOS", primary: false };
    }

    if (tier.status === "coming_soon" || !tier.checkout) {
      return { href: buildWaitlistPath(tierId), label: "Join the waitlist", primary: false };
    }

    return { href: buildWaitlistPath(tierId), label: "Join the waitlist", primary: false };
  }, [billingCycle, columnId, initialInviteCode, proActive, tier, tierId]);

  return (
    <div className="esi-billing-page esi-billing-panel">
      <header className="esi-billing-panel__intro">
        <p className="esi-billing-panel__lede">
          One account across the time machine: portfolio, Chronicle, Echo, and desk. Switch plan
          tabs like channels; details update in place.
        </p>
        <div className="esi-billing-panel__cycle-wrap">
          <div className="esi-billing-panel__cycle" role="group" aria-label="Billing cycle">
            <button
              type="button"
              className={`esi-billing-panel__cycle-btn${billingCycle === "monthly" ? " is-active" : ""}`}
              onClick={() => setBillingCycle("monthly")}
            >
              Monthly
            </button>
            <button
              type="button"
              className={`esi-billing-panel__cycle-btn${billingCycle === "yearly" ? " is-active" : ""}`}
              onClick={() => setBillingCycle("yearly")}
            >
              Yearly
            </button>
          </div>
          {billingCycle === "yearly" ? (
            <p className="esi-billing-panel__cycle-note">{pricingPage.yearlySavings}</p>
          ) : null}
        </div>
      </header>

      <div className="esi-billing-panel__shell">
        <nav className="esi-billing-panel__rail" aria-label="Plan categories">
          <p className="esi-billing-panel__rail-label">You</p>
          <ul className="esi-billing-panel__rail-list">
            {pricingColumns
              .filter((col) => col.id === "free" || col.id === "individual")
              .map((col) => {
                const active = col.id === columnId;
                const badge =
                  col.id === "free" && !proActive
                    ? "Current"
                    : col.id === "individual" && proActive
                      ? activating
                        ? "Activating"
                        : "Active"
                      : null;
                return (
                  <li key={col.id}>
                    <button
                      type="button"
                      className={`esi-billing-panel__rail-item${active ? " is-active" : ""}`}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setColumnId(col.id)}
                    >
                      <span className="esi-billing-panel__rail-copy">
                        <span className="esi-billing-panel__rail-title">{col.title}</span>
                        <span className="esi-billing-panel__rail-hint">{COLUMN_RAIL_HINTS[col.id]}</span>
                      </span>
                      {badge ? <span className="esi-billing-panel__rail-badge">{badge}</span> : null}
                    </button>
                  </li>
                );
              })}
          </ul>
          <p className="esi-billing-panel__rail-label esi-billing-panel__rail-label--spaced">Studio</p>
          <ul className="esi-billing-panel__rail-list">
            {pricingColumns
              .filter((col) => col.id === "teams" || col.id === "enterprise")
              .map((col) => {
                const active = col.id === columnId;
                return (
                  <li key={col.id}>
                    <button
                      type="button"
                      className={`esi-billing-panel__rail-item${active ? " is-active" : ""}`}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setColumnId(col.id)}
                    >
                      <span className="esi-billing-panel__rail-copy">
                        <span className="esi-billing-panel__rail-title">{col.title}</span>
                        <span className="esi-billing-panel__rail-hint">{COLUMN_RAIL_HINTS[col.id]}</span>
                      </span>
                      <span className="esi-billing-panel__rail-badge">
                        {col.id === "enterprise" ? "Sales" : "Soon"}
                      </span>
                    </button>
                  </li>
                );
              })}
          </ul>
        </nav>

        <section className="esi-billing-panel__main" aria-live="polite">
          <div className="esi-billing-panel__main-head">
            <div>
              <p className="esi-billing-panel__channel">
                {column.options && column.options.length > 1 ? `# ${tier.label}` : `# ${column.title}`}
              </p>
              <h2 className="esi-billing-panel__plan-title">{column.title}</h2>
              <p className="esi-billing-panel__plan-blurb">{tierBlurb}</p>
            </div>
            <div className="esi-billing-panel__price-block">
              <p className="esi-billing-panel__price">{tierPriceDisplay(tier, billingCycle)}</p>
              {subline ? <p className="esi-billing-panel__price-sub">{subline}</p> : null}
            </div>
          </div>

          {column.options && column.options.length > 1 ? (
            <div className="esi-billing-panel__tabs" role="tablist" aria-label={`${column.title} tiers`}>
              {column.options.map((opt) => {
                const optTier = pricingTiers[opt.id];
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={tierId === opt.id}
                    className={`esi-billing-panel__tab${tierId === opt.id ? " is-active" : ""}`}
                    onClick={() => setSelected((s) => ({ ...s, [columnId]: opt.id }))}
                  >
                    <span className="esi-billing-panel__tab-label">{opt.label}</span>
                    <span className="esi-billing-panel__tab-meta">
                      {optTier.status === "coming_soon"
                        ? columnId === "enterprise"
                          ? "Sales"
                          : "Waitlist"
                        : optTier.checkout
                          ? "Beta"
                          : "Open"}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}

          <div className="esi-billing-panel__sections">
            <div className="esi-billing-panel__section esi-billing-panel__section--row">
              <div className="esi-billing-panel__section-label">
                <h3>Billing cycle</h3>
                <p>How often this plan renews.</p>
              </div>
              <p className="esi-billing-panel__row-value">{cycleLabel}</p>
            </div>

            <div className="esi-billing-panel__section">
              <div className="esi-billing-panel__section-label">
                <h3>Included</h3>
                <p>{tier.includesLabel ?? "What you get on this plan."}</p>
              </div>
              <ul className="esi-billing-panel__features">
                {features.map((feature) => (
                  <li key={feature}>
                    <CheckIcon />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="esi-billing-panel__section esi-billing-panel__section--row">
              <div className="esi-billing-panel__section-label">
                <h3>Status</h3>
                <p>Where this tier sits in the time machine.</p>
              </div>
              <p className="esi-billing-panel__row-value">
                {isCurrentFree
                  ? "Current plan"
                  : isActiveBeta
                    ? activating
                      ? "Activating"
                      : "Active on this account"
                    : columnId === "enterprise"
                      ? "Talk to sales for GOS"
                      : tier.status === "coming_soon"
                        ? "Waitlist: seats open in order"
                        : "Available: pay monthly, no invite"}
              </p>
            </div>

            <div className="esi-billing-panel__section esi-billing-panel__section--action">
              <div className="esi-billing-panel__section-label">
                <h3>Access</h3>
                <p>
                  {isCurrentFree
                    ? "You are on Free Plan. Upgrade to Individual Beta Test for GOS (pay monthly, no invite)."
                    : isActiveBeta
                      ? "Beta Test is live on this account. Manage Stripe or open Studio."
                      : columnId === "enterprise"
                        ? "Enterprise GOS is a sales conversation for custom deployment."
                        : tier.status === "coming_soon"
                          ? "This tier is on the waitlist. Seats open as capacity allows."
                          : "Checkout confirms the final amount with tax. No invite code for GOS."}
                </p>
              </div>
              <div className="esi-billing-panel__actions">
                {isActiveBeta ? (
                  <ProPlanActiveFoot
                    subscription={subscription}
                    checkoutSuccess={checkoutSuccess}
                    activating={activating}
                    timedOut={timedOut}
                  />
                ) : resolveCta && "disabled" in resolveCta && resolveCta.disabled ? (
                  <span className="esi-billing-panel__cta esi-billing-panel__cta--current" aria-disabled="true">
                    {resolveCta.label}
                  </span>
                ) : resolveCta && "href" in resolveCta && resolveCta.href ? (
                  columnId === "individual" && tierId === "beta-test" && !proActive ? (
                    <button
                      type="button"
                      className="esi-billing-panel__cta esi-billing-panel__cta--primary"
                      onClick={goToCheckout}
                    >
                      {resolveCta.label}
                    </button>
                  ) : (
                    <Link
                      href={resolveCta.href}
                      className={`esi-billing-panel__cta${
                        resolveCta.primary ? " esi-billing-panel__cta--primary" : ""
                      }`}
                    >
                      {resolveCta.label}
                    </Link>
                  )
                ) : null}
              </div>
            </div>
          </div>
        </section>
      </div>

      {!proActive ? (
        <p className="esi-billing-panel__footnote">
          Includes Stripe processing. Final amount confirmed at checkout.
        </p>
      ) : null}
    </div>
  );
}
