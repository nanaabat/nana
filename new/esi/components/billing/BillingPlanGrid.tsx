"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ProPlanActiveFoot } from "@/components/billing/ProPlanActiveFoot";
import { useSubscriptionActivation } from "@/hooks/useSubscriptionActivation";
import {
  buildCheckoutPath,
  checkoutPathForTier,
  CONTACT_SALES_PATH,
  GOS_START_PATH,
  pricingColumns,
  pricingPage,
  pricingTiers,
  tierCtaHref,
  tierCtaLabel,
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
  initialProduct?: string;
  /** When true, omit page lede (AccountSettingsShell already provides the head). */
  embeddedInSettings?: boolean;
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
  free: "Account, /explore, and II.I photo/video posts. CAD and other acting are paid.",
  individual: "GOS first, then Beta Test, then Pro and up on the waitlist.",
  teams: "Invite-gated studio seats: Core, Beta Core, Premium.",
  enterprise: "Core starts with contact sales for GOS. Custom is waitlist.",
};

/** Lounge-style rail hints short channel descriptions under each plan tab. */
const COLUMN_RAIL_HINTS: Record<PricingColumnId, string> = {
  free: "Look + posts",
  individual: "Pro ladder",
  teams: "Studio seats",
  enterprise: "Org GOS",
};

const TIER_BLURBS: Partial<Record<PricingTierId, string>> = {
  free: "Account, /explore, and II.I photo/video posts.",
  gos: "Pro: GOS Seal, store, restore. Flat monthly.",
  "beta-test": "Pro Beta: GOS + all models. Invite required.",
  pro: "Pro: GOS Seal, store, restore. Flat $22.99/mo.",
  "pro-beta": "Pro Beta: GOS + all models. Invite required.",
  "pro-plus": "Pro+: higher model limits. Invite required.",
  plus: "Plus: ultra model limits. Invite required.",
  "teams-core": "Echo + Mist. $39.99/user. Invite or waitlist.",
  "teams-beta-core": "Full models. $49.99/user. Invite or waitlist.",
  "teams-standard": "Shared vaults & team billing. Waitlist.",
  "teams-premium": "Full models + admin. $89.99/user. Invite or waitlist.",
  "enterprise-core": "Enterprise GOS. Get started via contact sales.",
  "enterprise-custom": "Other enterprise products. Waitlist.",
};

function initialSelection(product?: string): Record<PricingColumnId, PricingTierId> {
  const base: Record<PricingColumnId, PricingTierId> = {
    free: "free",
    individual: "pro",
    teams: "teams-beta-core",
    enterprise: "enterprise-core",
  };
  if (product === "gos" || product === "pro") base.individual = "pro";
  if (product === "pro-beta" || product === "beta-test") base.individual = "pro-beta";
  if (product === "pro-plus") base.individual = "pro-plus";
  if (product === "plus") base.individual = "plus";
  if (product === "teams-core") base.teams = "teams-core";
  if (product === "teams-beta-core") base.teams = "teams-beta-core";
  if (product === "teams-premium") base.teams = "teams-premium";
  return base;
}

export function BillingPlanGrid({
  subscription,
  checkoutSuccess = false,
  initialInviteCode = "",
  initialProduct = "",
  embeddedInSettings = false,
}: BillingPlanGridProps) {
  const router = useRouter();
  const { activating, active: activated, timedOut } = useSubscriptionActivation({
    checkoutSuccess,
    initiallyActive: Boolean(subscription?.active),
  });
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");
  const [columnId, setColumnId] = useState<PricingColumnId>(() => {
    if (
      initialProduct === "teams-core" ||
      initialProduct === "teams-beta-core" ||
      initialProduct === "teams-premium"
    ) {
      return "teams";
    }
    if (
      subscription?.active ||
      activated ||
      initialProduct === "gos" ||
      initialProduct === "pro" ||
      initialProduct === "pro-beta" ||
      initialProduct === "pro-plus" ||
      initialProduct === "plus"
    ) {
      return "individual";
    }
    return "free";
  });
  const [selected, setSelected] = useState<Record<PricingColumnId, PricingTierId>>(() =>
    initialSelection(initialProduct),
  );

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
  const isActivePaid =
    proActive &&
    ((columnId === "individual" &&
      (tierId === "pro" ||
        tierId === "pro-beta" ||
        tierId === "pro-plus" ||
        tierId === "plus" ||
        tierId === "beta-test" ||
        tierId === "gos")) ||
      (columnId === "teams" &&
        (tierId === "teams-core" ||
          tierId === "teams-beta-core" ||
          tierId === "teams-premium")) ||
      initialProduct === "gos" ||
      initialProduct === "pro" ||
      initialProduct === "teams-core" ||
      initialProduct === "teams-beta-core" ||
      initialProduct === "teams-premium");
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

    if (tierId === "pro-beta" || tierId === "beta-test") {
      if (proActive) return null;
      const path =
        checkoutPathForTier("pro-beta", billingCycle) ??
        buildCheckoutPath({
          product: "pro-beta",
          cycle: billingCycle,
          invite: initialInviteCode.trim() || undefined,
        });
      return { href: path, label: "Join beta test", primary: true };
    }

    if (tier.gosStart) {
      if (proActive) return null;
      return { href: GOS_START_PATH, label: "Get started", primary: true };
    }

    if (tier.ctaKind === "contact_sales") {
      return { href: CONTACT_SALES_PATH, label: "Get started", primary: false };
    }

    if (tier.ctaKind === "waitlist") {
      return { href: buildWaitlistPath(tierId), label: "Join waitlist", primary: false };
    }

    return {
      href: tierCtaHref(tierId, { cycle: billingCycle }),
      label: tierCtaLabel(tier),
      primary: false,
    };
  }, [billingCycle, columnId, initialInviteCode, proActive, tier, tierId]);

  return (
    <div
      className={`esi-billing-page esi-billing-panel${embeddedInSettings ? " esi-billing-panel--embedded" : ""}`}
    >
      <header className="esi-billing-panel__intro">
        {embeddedInSettings ? null : (
          <p className="esi-billing-panel__lede">
            One account across the time machine: portfolio, Chronicle, Echo, and desk. Switch plan
            tabs like channels; details update in place.
          </p>
        )}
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
                const optId = selected[col.id];
                const optTier = pricingTiers[optId];
                const badge =
                  optTier.ctaKind === "contact_sales"
                    ? "Sales"
                    : optTier.ctaKind === "waitlist"
                      ? "Soon"
                      : "Open";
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
                      <span className="esi-billing-panel__rail-badge">{badge}</span>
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
                const meta =
                  optTier.ctaKind === "waitlist"
                    ? "Waitlist"
                    : optTier.ctaKind === "contact_sales"
                      ? "Sales"
                      : optTier.checkout
                        ? "Beta"
                        : optTier.gosStart
                          ? "GOS"
                          : "Open";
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
                    <span className="esi-billing-panel__tab-meta">{meta}</span>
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
                  : isActivePaid
                    ? activating
                      ? "Activating"
                      : "Active on this account"
                    : tier.ctaKind === "contact_sales"
                      ? "Talk to sales for GOS"
                      : tier.ctaKind === "waitlist"
                        ? "Waitlist: seats open in order"
                        : tier.gosStart
                          ? "Available: GOS get started"
                          : "Available: pay monthly, no invite"}
              </p>
            </div>

            <div className="esi-billing-panel__section esi-billing-panel__section--action">
              <div className="esi-billing-panel__section-label">
                <h3>Access</h3>
                <p>
                  {isCurrentFree
                    ? "You are on Free Plan. Upgrade to Individual GOS or Beta Test for paid acting."
                    : isActivePaid
                      ? "Paid plan is live on this account. Manage Stripe or open Studio."
                      : tier.ctaKind === "contact_sales"
                        ? "Enterprise Core GOS starts with a sales conversation."
                        : tier.ctaKind === "waitlist"
                          ? "This tier is on the waitlist. Seats open as capacity allows."
                          : tier.gosStart
                            ? "Get started opens account + GOS Core checkout. No invite code."
                            : "Checkout confirms the final amount with tax. No invite code for GOS."}
                </p>
              </div>
              <div className="esi-billing-panel__actions">
                {isActivePaid ? (
                  <ProPlanActiveFoot
                    subscription={subscription}
                    checkoutSuccess={checkoutSuccess}
                    activating={activating}
                    timedOut={timedOut}
                    product={
                      initialProduct ||
                      (tierId === "gos"
                        ? "gos"
                        : tierId === "teams-core" ||
                            tierId === "teams-beta-core" ||
                            tierId === "teams-premium"
                          ? tierId
                          : "")
                    }
                  />
                ) : resolveCta && "disabled" in resolveCta && resolveCta.disabled ? (
                  <span className="esi-billing-panel__cta esi-billing-panel__cta--current" aria-disabled="true">
                    {resolveCta.label}
                  </span>
                ) : resolveCta && "href" in resolveCta && resolveCta.href ? (
                  tierId === "beta-test" && !proActive ? (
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
