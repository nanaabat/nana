"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { EsiLogoMark } from "@/components/brand/EsiLogo";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";
import { CheckoutPaymentForm } from "@/components/pricing/CheckoutPaymentForm";
import { BEGIN_PATH } from "@/lib/auth/returning-visitor";
import { DOUD_CAMPUS_PAYMENT_HOLD, doudCampusCollectPayment } from "@/lib/doud-campus/cohort-terms";
import { DOUD_CAMPUS_OPENING_PATH } from "@/lib/doud-campus/opening";
import { DOUD_CAMPUS_BILLING_DELAYED_COPY } from "@/lib/doud-campus/billing-delay";
import {
  DOUD_CAMPUS_CHECKOUT_CANCEL,
  DOUD_CAMPUS_PRICING_PATH,
  DOUD_CAMPUS_PRIVACY,
  DOUD_CAMPUS_TERMS,
  doudCampusCheckoutPlan,
  doudCampusOwnCheckoutPath,
  type DoudCampusCheckoutId,
} from "@/lib/doud-campus/program";

function formatUsd(amount: number): string {
  return amount.toFixed(2);
}

export function DoudCampusCheckout({
  planId,
  userEmail,
  firstMonthFree = false,
  billingDelayed = false,
}: {
  planId: DoudCampusCheckoutId | null;
  userEmail?: string | null;
  /** Staff waived the first month. $0 today, then this plan's price. */
  firstMonthFree?: boolean;
  /** Billing not enabled yet: card on file only. */
  billingDelayed?: boolean;
}) {
  const plan = doudCampusCheckoutPlan(planId);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const returnPath = plan ? doudCampusOwnCheckoutPath(plan.id) : DOUD_CAMPUS_PRICING_PATH;
  const intentPayload = useMemo(() => (plan ? { plan: plan.id, ui_mode: "elements" } : null), [plan]);

  if (!doudCampusCollectPayment()) {
    return (
      <div className="doud-campus-hold">
        <p>{DOUD_CAMPUS_PAYMENT_HOLD}</p>
      </div>
    );
  }

  if (!plan || !intentPayload) {
    return (
      <div className="esi-checkout-page">
        <section className="esi-checkout-split__payment" aria-label="Checkout">
          <div className="esi-checkout-split__payment-inner">
            <p className="esi-checkout-split__notice">Pick a student plan first.</p>
            <p className="esi-checkout-split__hint">
              <Link href={DOUD_CAMPUS_PRICING_PATH}>Back to Doud Campus pricing</Link>
            </p>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="esi-checkout-page">
      <section className="esi-checkout-split__summary" aria-label="Order summary">
        <div className="esi-checkout-split__summary-inner">
          <div className="esi-checkout-split__topbar">
            <Link href={DOUD_CAMPUS_PRICING_PATH} className="esi-checkout-split__back" aria-label="Back to pricing">
              ←
            </Link>
            <EsiHomeLink className="esi-checkout-split__mark">
              <EsiLogoMark size={20} />
            </EsiHomeLink>
          </div>

          <p className="esi-checkout-split__kicker">Subscribe to Doud Campus</p>

          <p className="esi-checkout-split__hero-total">
            <span className="esi-checkout-split__hero-amount">
              ${formatUsd(firstMonthFree ? 0 : plan.usd)}
            </span>
            <span className="esi-checkout-split__hero-period">
              {firstMonthFree ? "today" : plan.period}
            </span>
          </p>

          <div className="esi-checkout-split__product-card">
            <div className="esi-checkout-split__product-head">
              <div className="esi-checkout-split__product-brand">
                <EsiLogoMark size={18} />
                <span>Doud Campus</span>
              </div>
              <span className="esi-checkout-split__product-price">
                ${formatUsd(firstMonthFree ? 0 : plan.usd)}
              </span>
            </div>
            <p className="esi-checkout-split__product-desc">
              {billingDelayed
                ? `${DOUD_CAMPUS_BILLING_DELAYED_COPY} Plan: $${formatUsd(plan.usd)} ${plan.period}. ${DOUD_CAMPUS_CHECKOUT_CANCEL}`
                : firstMonthFree
                  ? `First month waived. $0.00 today. Then $${formatUsd(plan.usd)} ${plan.period}. ${DOUD_CAMPUS_CHECKOUT_CANCEL}`
                  : plan.disclosure}
            </p>
            <p className="esi-checkout-split__product-meta">{plan.billed}</p>
            {"equivalent" in plan ? <p className="esi-checkout-split__product-meta">{plan.equivalent}</p> : null}
          </div>

          <dl className="esi-checkout-split__breakdown">
            <div>
              <dt>Subtotal</dt>
              <dd>${formatUsd(firstMonthFree ? 0 : plan.usd)}</dd>
            </div>
            {firstMonthFree ? (
              <div>
                <dt>First month waived</dt>
                <dd>$0.00</dd>
              </div>
            ) : null}
            <div>
              <dt>Taxes & fees</dt>
              <dd>$0.00</dd>
            </div>
            <div className="esi-checkout-split__breakdown-total">
              <dt>Total due today</dt>
              <dd>${formatUsd(firstMonthFree ? 0 : plan.usd)}</dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="esi-checkout-split__payment" aria-label="Checkout">
        <div className="esi-checkout-split__payment-inner">
          {userEmail ? (
            <>
              <p className="esi-checkout-split__section-label">Contact information</p>
              <label className="esi-checkout-split__field esi-checkout-split__field--plain">
                <span className="sr-only">Email</span>
                <input type="email" value={userEmail} readOnly className="esi-checkout-split__input" />
              </label>
            </>
          ) : (
            <p className="esi-checkout-split__signin">
              <Link href={`${BEGIN_PATH}?next=${encodeURIComponent(returnPath)}`}>Get started</Link> or{" "}
              <Link href={`/login?redirect=${encodeURIComponent(returnPath)}`}>Sign in</Link> to continue.
            </p>
          )}

          <label className="esi-checkout-split__legal-check">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              required
            />
            <span>
              I accept the <Link href={DOUD_CAMPUS_TERMS.href}>Terms</Link> and{" "}
              <Link href={DOUD_CAMPUS_PRIVACY.href}>Privacy Policy</Link> (including Doud Campus billing and
              cancellation).
            </span>
          </label>

          {userEmail ? (
            <>
              <p className="esi-checkout-split__section-label">Payment method</p>
              <CheckoutPaymentForm
                inviteCode=""
                billingCycle="monthly"
                country="US"
                region=""
                userEmail={userEmail}
                termsAccepted={acceptedTerms}
                firstMonthFree={firstMonthFree}
                intentPath="/api/doud-campus/checkout"
                intentPayload={intentPayload}
                successPath={`${DOUD_CAMPUS_OPENING_PATH}?checkout=success`}
                onError={setError}
              />
            </>
          ) : null}

          {error ? <p className="esi-checkout-split__hint">{error}</p> : null}

          <p className="esi-checkout-split__legal">
            Cancellation stops future renewals. Cancellation does not refund the current period. We keep a
            record of Terms acceptance for each subscription.
          </p>
        </div>
      </section>
    </div>
  );
}
