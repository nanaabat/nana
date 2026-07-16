"use client";

import { useCallback, useState } from "react";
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
import {
  buildWaitlistPath,
  CONTACT_SALES_GOS_PATH,
} from "@/lib/pricing/waitlist-content";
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

function ctaLabel(
  columnId: PricingColumnId,
  tier: (typeof pricingTiers)[PricingTierId],
  variant: PricingTiersProps["variant"],
): string {
  if (variant === "choose") {
    if (columnId === "free") return "Continue free";
    if (tier.checkout) return "Continue with Beta Test";
  }
  if (columnId === "free") return "Get started";
  if (tier.checkout) return "Join beta test";
  if (columnId === "enterprise") return "Contact sales for GOS";
  if (columnId === "teams") return "Join the waitlist";
  return "Join the waitlist";
}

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
    individual: "beta-test",
    teams: "teams-core",
    enterprise: "enterprise",
  });

  const resolveCta = useCallback(
    (columnId: PricingColumnId, tierId: PricingTierId) => {
      const tier = pricingTiers[tierId];
      const label = ctaLabel(columnId, tier, variant);

      if (isBilling && billing) {
        if (columnId === "free") {
          if (!billing.proActive) {
            return { label: "Current plan", disabled: true, current: true };
          }
          return { href: "/dashboard", label: "Open portfolio", primary: false };
        }

        if (columnId === "individual" && tierId === "beta-test") {
          if (billing.proActive) {
            return null;
          }
          const path =
            checkoutPathForTier("beta-test", billingCycle) ??
            buildCheckoutPath({
              cycle: billingCycle,
              invite: billing.initialInviteCode?.trim() || undefined,
            });
          return { href: path, label: "Join beta test", primary: true };
        }

        if (columnId === "enterprise") {
          return { href: CONTACT_SALES_GOS_PATH, label: "Contact sales for GOS", primary: false };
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
        if (columnId === "enterprise") {
          return { href: CONTACT_SALES_GOS_PATH, label: "Contact sales for GOS", primary: false };
        }
        if (tier.status === "coming_soon") {
          return { href: buildWaitlistPath(tierId), label: "Join the waitlist", primary: false };
        }
        if (tier.checkout) {
          return {
            href: checkoutPathForTier("beta-test", billingCycle) ?? buildCheckoutPath({ cycle: billingCycle }),
            label,
            primary: true,
          };
        }
        return { href: buildWaitlistPath(tierId), label: "Join the waitlist", primary: false };
      }

      if (columnId === "free") {
        return isLoggedIn
          ? { href: "/workspace", label: "Open workspace", primary: false }
          : { href: "/begin", label, primary: true };
      }

      if (columnId === "enterprise") {
        return { href: CONTACT_SALES_GOS_PATH, label: "Contact sales for GOS", primary: false };
      }

      if (tier.status === "coming_soon") {
        return { href: buildWaitlistPath(tierId), label, primary: false };
      }

      if (tier.checkout) {
        return {
          href: checkoutPathForTier("beta-test", billingCycle) ?? buildCheckoutPath({ cycle: billingCycle }),
          label,
          primary: true,
        };
      }

      return { href: buildWaitlistPath(tierId), label, primary: false };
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

  const goToWaitlist = useCallback(
    (tierId: PricingTierId) => {
      router.push(buildWaitlistPath(tierId));
    },
    [router],
  );

  const goToContactSales = useCallback(() => {
    router.push(CONTACT_SALES_GOS_PATH);
  }, [router]);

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
          const isActiveBeta =
            isBilling &&
            billing &&
            billing.proActive &&
            column.id === "individual" &&
            tierId === "beta-test";
          const subline = tierPriceSubline(tier, billingCycle);

          return (
            <article
              key={column.id}
              className={`esi-pricing__card${isPrimary || isActiveBeta ? " esi-pricing__card--featured" : ""}${
                isCurrentFree ? " esi-pricing__card--current" : ""
              }${isActiveBeta ? " esi-pricing__card--active" : ""}`}
              role="listitem"
            >
              <div className="esi-pricing__card-body">
                <header className="esi-pricing__card-head">
                  <div className="esi-pricing__card-head-row">
                    <h3 className="esi-pricing__card-title">{column.title}</h3>
                    {isCurrentFree ? (
                      <span className="esi-pricing__plan-badge">Current plan</span>
                    ) : null}
                    {isActiveBeta ? (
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
                        onClick={() => {
                          if (column.id === "individual" && opt.id === "beta-test") {
                            if (isBilling && billing?.proActive) {
                              setSelected((s) => ({ ...s, [column.id]: opt.id }));
                              return;
                            }
                            if (isBilling) {
                              goToCheckout();
                              return;
                            }
                            goToCheckout();
                            return;
                          }
                          if (column.id === "enterprise") {
                            goToContactSales();
                            return;
                          }
                          const optTier = pricingTiers[opt.id];
                          if (optTier.status === "coming_soon") {
                            goToWaitlist(opt.id);
                            return;
                          }
                          setSelected((s) => ({ ...s, [column.id]: opt.id }));
                        }}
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
                {isActiveBeta && billing ? (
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
