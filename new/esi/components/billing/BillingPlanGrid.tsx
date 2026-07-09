"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ProPlanActiveFoot } from "@/components/billing/ProPlanActiveFoot";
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
import { buildWaitlistPath } from "@/lib/pricing/waitlist-content";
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
  free: "Public presence — portfolio, browse, and message. No card required.",
  individual: "Your private time machine — timeline, desk, Echo, restore any moment.",
  teams: "Shared vaults and centralized billing when the studio is ready.",
  enterprise: "Custom deployment, dedicated support, and security review.",
};

/** Lounge-style rail hints — short channel descriptions under each plan tab. */
const COLUMN_RAIL_HINTS: Record<PricingColumnId, string> = {
  free: "Public Chronicle",
  individual: "Private timeline",
  teams: "Studio seats",
  enterprise: "Custom deploy",
};

const TIER_BLURBS: Partial<Record<PricingTierId, string>> = {
  free: "Share work, browse designers, message — no card.",
  pro: "Full time machine: Chronicle, desk, Echo, restore.",
  "pro-plus": "Higher limits & early connectors — waitlist.",
  plus: "Expanded collaboration — waitlist.",
  "teams-standard": "Shared vaults & team billing — waitlist.",
  "teams-premium": "SSO, admin, priority — waitlist.",
  enterprise: "Deployment, DPA, dedicated support — waitlist.",
};

const TIER_DETAILS: Partial<Record<PricingTierId, readonly string[]>> = {
  free: [
    "Public profile & portfolio on Esi",
    "Browse other designers' work",
    "View project contents shared publicly",
    "Message people on Esi",
    "Desktop app download available",
    "No credit card required",
  ],
  pro: [
    "Web workspace & full version timeline",
    "Desktop app — pair a project folder",
    "Every save captured automatically",
    "Restore any moment on the timeline",
    "Echo for Rhino — design history in Rhino 7/8",
    "Branch, compare & merge workflows",
    "Private vaults (not public by default)",
    "Invite code required during beta",
  ],
  "pro-plus": [
    "Everything in Pro",
    "Higher vault storage & retention",
    "Priority sync & export queues",
    "Early access to new connectors",
    "Details finalize as beta expands",
  ],
  plus: [
    "Everything in Pro",
    "Expanded collaboration seats",
    "Shared vault workflows",
    "Studio-ready handoff tools",
    "Details finalize as beta expands",
  ],
  "teams-standard": [
    "Everything in Individual Pro",
    "Centralized team billing",
    "Shared team vaults",
    "Role-based access controls",
    "Channel-style studio coordination",
    "Details coming soon — join the waitlist",
  ],
  "teams-premium": [
    "Everything in Teams Standard",
    "SSO / SAML",
    "Admin controls & audit trail",
    "Priority support lane",
    "Details coming soon — join the waitlist",
  ],
  enterprise: [
    "Everything in Teams",
    "Custom deployment options",
    "Dedicated support contact",
    "Security review & DPA",
    "Volume licensing conversation",
  ],
};

export function BillingPlanGrid({
  subscription,
  checkoutSuccess = false,
  initialInviteCode = "",
}: BillingPlanGridProps) {
  const router = useRouter();
  const [activating, setActivating] = useState(checkoutSuccess && !subscription?.active);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");
  const [columnId, setColumnId] = useState<PricingColumnId>(
    subscription?.active ? "individual" : "free",
  );
  const [selected, setSelected] = useState<Record<PricingColumnId, PricingTierId>>({
    free: "free",
    individual: "pro",
    teams: "teams-standard",
    enterprise: "enterprise",
  });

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
  const column = pricingColumns.find((c) => c.id === columnId)!;
  const tierId = selected[columnId];
  const tier = pricingTiers[tierId];
  const features = TIER_DETAILS[tierId] ?? tier.features;
  const subline = tierPriceSubline(tier, billingCycle);
  const tierBlurb = TIER_BLURBS[tierId] ?? COLUMN_BLURBS[columnId];
  const isCurrentFree = !proActive && columnId === "free";
  const isActivePro = proActive && columnId === "individual" && tierId === "pro";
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

    if (columnId === "individual" && tierId === "pro") {
      if (proActive) return null;
      const path =
        checkoutPathForTier("pro", billingCycle) ??
        buildCheckoutPath({
          cycle: billingCycle,
          invite: initialInviteCode.trim() || undefined,
        });
      return { href: path, label: "Get Pro", primary: true };
    }

    if (tier.status === "coming_soon" || !tier.checkout) {
      return { href: buildWaitlistPath(tierId), label: "Join waitlist", primary: false };
    }

    return { href: buildWaitlistPath(tierId), label: "Join waitlist", primary: false };
  }, [billingCycle, columnId, initialInviteCode, proActive, tier, tierId]);

  return (
    <div className="esi-billing-page esi-billing-panel">
      <header className="esi-billing-panel__intro">
        <p className="esi-billing-panel__lede">
          One account across the time machine — portfolio, Chronicle, Echo, and desk. Switch plan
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
                      <span className="esi-billing-panel__rail-badge">Soon</span>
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
                        ? "Waitlist"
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
                  : isActivePro
                    ? activating
                      ? "Activating"
                      : "Active on this account"
                    : tier.status === "coming_soon"
                      ? "Waitlist — seats open in order"
                      : "Available with invite"}
              </p>
            </div>

            <div className="esi-billing-panel__section esi-billing-panel__section--action">
              <div className="esi-billing-panel__section-label">
                <h3>Access</h3>
                <p>
                  {isCurrentFree
                    ? "You are on Free. Upgrade Individual → Pro when you have an invite."
                    : isActivePro
                      ? "Pro is live on this account. Manage Stripe or open Studio."
                      : tier.status === "coming_soon"
                        ? "This tier is on the waitlist — we will open seats in order."
                        : "Checkout confirms the final amount with tax."}
                </p>
              </div>
              <div className="esi-billing-panel__actions">
                {isActivePro ? (
                  <ProPlanActiveFoot
                    subscription={subscription}
                    checkoutSuccess={checkoutSuccess}
                    activating={activating}
                  />
                ) : resolveCta && "disabled" in resolveCta && resolveCta.disabled ? (
                  <span className="esi-billing-panel__cta esi-billing-panel__cta--current" aria-disabled="true">
                    {resolveCta.label}
                  </span>
                ) : resolveCta && "href" in resolveCta && resolveCta.href ? (
                  columnId === "individual" && tierId === "pro" && !proActive ? (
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
