"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ProPlanActiveFoot } from "@/components/billing/ProPlanActiveFoot";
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

function CheckIcon() {
  return (
    <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden className="esi-pricing__check">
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

type PricingTiersProps = {
  isLoggedIn?: boolean;
  variant?: "auth" | "page" | "billing" | "choose";
  needsOnboarding?: boolean;
  billing?: {
    subscription: SubscriptionSummary | null;
    checkoutSuccess?: boolean;
    initialInviteCode?: string;
    proActive: boolean;
    activating?: boolean;
  };
};

export function PricingTiers({
  isLoggedIn = false,
  variant = "page",
  needsOnboarding = false,
  billing,
}: PricingTiersProps) {
  const router = useRouter();
  const isBilling = variant === "billing" && Boolean(billing);
  const isChoose = variant === "choose";
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");
  const [selected, setSelected] = useState<Record<PricingColumnId, PricingTierId>>({
    free: "free",
    individual: "pro",
    teams: "teams-beta-core",
    enterprise: "enterprise-core",
  });

  const resolveCta = useCallback(
    (columnId: PricingColumnId, tierId: PricingTierId) => {
      const tier = pricingTiers[tierId];
      const label = tierCtaLabel(tier, variant);

      if (isBilling && billing) {
        if (columnId === "free") {
          if (!billing.proActive) {
            return { label: "Current plan", disabled: true, current: true };
          }
          return { href: "/dashboard", label: "Open portfolio", primary: false };
        }

        if (tierId === "pro-beta" || tierId === "beta-test") {
          if (billing.proActive) {
            return null;
          }
          const path =
            checkoutPathForTier("pro-beta", billingCycle) ??
            buildCheckoutPath({
              product: "pro-beta",
              cycle: billingCycle,
              invite: billing.initialInviteCode?.trim() || undefined,
            });
          return { href: path, label: "Join Pro Beta", primary: true };
        }

        if (tier.productCheckout) {
          if (billing.proActive) return null;
          return {
            href: buildCheckoutPath({ product: tier.productCheckout, cycle: "monthly" }),
            label: "Get started",
            primary: true,
          };
        }

        if (tier.gosStart) {
          if (billing.proActive) return null;
          return { href: GOS_START_PATH, label: "Get started", primary: true };
        }

        if (tier.ctaKind === "contact_sales") {
          return { href: CONTACT_SALES_PATH, label: "Get started", primary: false };
        }

        if (tier.ctaKind === "waitlist") {
          return { href: buildWaitlistPath(tierId), label: "Join waitlist", primary: false };
        }
      }

      if (isChoose) {
        if (columnId === "free") {
          return {
            href: needsOnboarding ? "/welcome?next=/workspace" : "/workspace",
            label,
            primary: true,
          };
        }
        if (tier.ctaKind === "contact_sales") {
          return { href: CONTACT_SALES_PATH, label: "Get started", primary: false };
        }
        if (tier.productCheckout) {
          return {
            href: buildCheckoutPath({ product: tier.productCheckout, cycle: "monthly" }),
            label,
            primary: true,
          };
        }
        if (tier.gosStart) {
          return { href: GOS_START_PATH, label, primary: true };
        }
        if (tier.checkout || tierId === "pro-beta") {
          return {
            href:
              checkoutPathForTier("pro-beta", billingCycle) ??
              buildCheckoutPath({ product: "pro-beta", cycle: billingCycle }),
            label,
            primary: true,
          };
        }
        return { href: buildWaitlistPath(tierId), label: "Join waitlist", primary: false };
      }

      if (columnId === "free") {
        return isLoggedIn
          ? { href: "/workspace", label: "Open workspace", primary: false }
          : { href: "/begin", label: "Get started", primary: true };
      }

      const href = tierCtaHref(tierId, { cycle: billingCycle, isLoggedIn });
      const primary =
        tier.gosStart ||
        Boolean(tier.checkout) ||
        Boolean(tier.productCheckout) ||
        tierId === "pro" ||
        tierId === "pro-beta" ||
        tierId === "pro-plus" ||
        tierId === "plus";
      return { href, label, primary };
    },
    [billing, billingCycle, isBilling, isChoose, isLoggedIn, needsOnboarding, variant],
  );

  const goToCheckout = useCallback(() => {
    router.push(
      buildCheckoutPath({
        cycle: billingCycle,
        invite: billing?.initialInviteCode?.trim() || undefined,
      }),
    );
  }, [billing?.initialInviteCode, billingCycle, router]);

  return (
    <>
      <div className="esi-pricing__cycle-wrap">
        <div className="esi-pricing__cycle" role="group" aria-label="Billing cycle">
          <button
            type="button"
            className={`esi-pricing__cycle-btn${billingCycle === "monthly" ? " is-active" : ""}`}
            onClick={() => setBillingCycle("monthly")}
          >
            Monthly
          </button>
          <button
            type="button"
            className={`esi-pricing__cycle-btn${billingCycle === "yearly" ? " is-active" : ""}`}
            onClick={() => setBillingCycle("yearly")}
          >
            Yearly
          </button>
        </div>
        {billingCycle === "yearly" ? (
          <p className="esi-pricing__cycle-note">{pricingPage.yearlySavings}</p>
        ) : null}
      </div>

      <div
        className={`esi-pricing__grid${
          variant === "auth" || variant === "choose"
            ? " esi-pricing__grid--auth"
            : variant === "billing"
              ? " esi-pricing__grid--billing"
              : ""
        }`}
        role="list"
      >
        {pricingColumns.map((column) => {
          const tierId = selected[column.id];
          const tier = pricingTiers[tierId];
          const cta = resolveCta(column.id, tierId);
          const isPrimary = cta != null && "primary" in cta && cta.primary;
          const isCurrentFree = isBilling && billing && !billing.proActive && column.id === "free";
          const isActivePaid =
            isBilling &&
            billing &&
            billing.proActive &&
            column.id === "individual" &&
            (tierId === "pro" ||
              tierId === "pro-beta" ||
              tierId === "pro-plus" ||
              tierId === "plus" ||
              tierId === "beta-test" ||
              tierId === "gos");
          const subline = tierPriceSubline(tier, billingCycle);

          return (
            <article
              key={column.id}
              className={`esi-pricing__card${isPrimary || isActivePaid ? " esi-pricing__card--featured" : ""}${
                isCurrentFree ? " esi-pricing__card--current" : ""
              }${isActivePaid ? " esi-pricing__card--active" : ""}`}
              role="listitem"
            >
              <div className="esi-pricing__card-body">
                <header className="esi-pricing__card-head">
                  <div className="esi-pricing__card-head-row">
                    <h3 className="esi-pricing__card-title">{column.title}</h3>
                    {isCurrentFree ? (
                      <span className="esi-pricing__plan-badge">Current plan</span>
                    ) : null}
                    {isActivePaid ? (
                      <span className="esi-pricing__plan-badge esi-pricing__plan-badge--active">
                        {billing?.activating ? "Activating" : "Active"}
                      </span>
                    ) : null}
                  </div>
                  <p className="esi-pricing__price">{tierPriceDisplay(tier, billingCycle)}</p>
                  {subline ? <p className="esi-pricing__price-sub">{subline}</p> : null}
                </header>

                {column.options && column.options.length > 1 ? (
                  <div className="esi-pricing__tabs" role="tablist" aria-label={`${column.title} plans`}>
                    {column.options.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        role="tab"
                        aria-selected={tierId === opt.id}
                        className={`esi-pricing__tab${tierId === opt.id ? " is-active" : ""}`}
                        onClick={() => setSelected((s) => ({ ...s, [column.id]: opt.id }))}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                ) : null}

                {tier.includesLabel ? (
                  <p className="esi-pricing__includes">{tier.includesLabel}</p>
                ) : column.id === "free" ? (
                  <p className="esi-pricing__includes">Includes:</p>
                ) : null}

                <ul className="esi-pricing__features">
                  {tier.features.map((feature) => (
                    <li key={feature}>
                      <CheckIcon />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="esi-pricing__card-foot">
                {isActivePaid && billing ? (
                  <ProPlanActiveFoot
                    subscription={billing.subscription}
                    checkoutSuccess={billing.checkoutSuccess}
                    activating={billing.activating}
                  />
                ) : cta && "disabled" in cta && cta.disabled ? (
                  <span className="esi-pricing__cta esi-pricing__cta--current" aria-disabled="true">
                    {cta.label}
                  </span>
                ) : cta && "href" in cta && cta.href ? (
                  tier.checkout && !isBilling && !isChoose ? (
                    <button
                      type="button"
                      className={`esi-pricing__cta${isPrimary ? " esi-pricing__cta--primary" : ""}`}
                      onClick={goToCheckout}
                    >
                      {cta.label}
                    </button>
                  ) : (
                    <Link
                      href={cta.href}
                      className={`esi-pricing__cta${isPrimary ? " esi-pricing__cta--primary" : ""}`}
                    >
                      {cta.label}
                    </Link>
                  )
                ) : null}
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}
