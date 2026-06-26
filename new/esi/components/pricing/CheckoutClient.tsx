"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startProCheckout } from "@/lib/billing/start-pro-checkout";
import {
  buildCheckoutPath,
  pricingPage,
  pricingTiers,
  tierPriceSubline,
  yearlyEffectiveMonthly,
  type BillingCycle,
} from "@/lib/pricing/tiers";
import { EsiLogoMark } from "@/components/brand/EsiLogo";
import {
  PaymentElementPanel,
  type CheckoutBreakdown,
} from "@/components/pricing/PaymentElementPanel";

type CheckoutStep = "invite" | "payment";

type CheckoutClientProps = {
  isLoggedIn: boolean;
  userEmail?: string | null;
  initialInviteCode?: string;
  canceled?: boolean;
  billingCycle?: BillingCycle;
  upgradeRequired?: boolean;
  publishableKey?: string;
};

function formatUsd(amount: number): string {
  return amount.toFixed(2);
}

export function CheckoutClient({
  isLoggedIn,
  userEmail,
  initialInviteCode = "",
  canceled = false,
  billingCycle: initialCycle = "monthly",
  upgradeRequired = false,
  publishableKey = "",
}: CheckoutClientProps) {
  const router = useRouter();
  const tier = pricingTiers.pro;
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(initialCycle);
  const [step, setStep] = useState<CheckoutStep>(initialInviteCode.trim() ? "payment" : "invite");
  const [inviteCode, setInviteCode] = useState(initialInviteCode.trim().toUpperCase());
  const [complimentary, setComplimentary] = useState(false);
  const [valid, setValid] = useState<boolean | null>(null);
  const [validating, setValidating] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [estimate, setEstimate] = useState<CheckoutBreakdown | null>(null);

  useEffect(() => {
    setBillingCycle(initialCycle);
  }, [initialCycle]);

  const priceSub = tierPriceSubline(tier, billingCycle);
  const yearlyEffective =
    tier.monthlyUsd != null ? yearlyEffectiveMonthly(tier.monthlyUsd) : null;

  function syncCheckoutUrl(cycle: BillingCycle, code = inviteCode) {
    const path = buildCheckoutPath({ cycle, invite: code.trim() || undefined });
    router.replace(path, { scroll: false });
  }

  function onBillingCycleChange(cycle: BillingCycle) {
    setBillingCycle(cycle);
    syncCheckoutUrl(cycle);
  }

  useEffect(() => {
    if (!inviteCode.trim()) {
      setValid(null);
      setComplimentary(false);
      return;
    }

    setValidating(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/invite/validate?code=${encodeURIComponent(inviteCode.trim())}`);
        const data = await res.json();
        setValid(Boolean(data.valid));
        setComplimentary(Boolean(data.complimentary));
      } catch {
        setValid(false);
        setComplimentary(false);
      } finally {
        setValidating(false);
      }
    }, 400);

    return () => clearTimeout(t);
  }, [inviteCode]);

  useEffect(() => {
    if (initialInviteCode.trim() && valid === true) {
      setStep("payment");
    }
  }, [initialInviteCode, valid]);

  function checkoutReturnPath(): string {
    return buildCheckoutPath({ cycle: billingCycle, invite: inviteCode.trim() || undefined });
  }

  function continueFromInvite() {
    if (!inviteCode.trim() || valid !== true) {
      setError("Enter a valid invite code to continue");
      return;
    }
    setError(null);
    setStep("payment");
    syncCheckoutUrl(billingCycle);
  }

  async function pay() {
    if (!inviteCode.trim() || valid !== true) {
      setError("A valid invite code is required");
      setStep("invite");
      return;
    }

    if (!isLoggedIn) {
      router.push(`/login?next=${encodeURIComponent(checkoutReturnPath())}`);
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const result = await startProCheckout({ inviteCode: inviteCode.trim(), billingCycle });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      if (result.type === "complimentary") {
        router.push("/billing?checkout=success");
        return;
      }
      window.location.href = result.url;
    } catch {
      setError("Network error — try again");
    } finally {
      setLoading(false);
    }
  }

  const subtotal = estimate?.subtotalUsd ?? tier.monthlyUsd ?? 0;
  const serviceFee = estimate?.bufferUsd ?? 0;
  const processingFee = estimate?.processingFeeUsd ?? 0;
  const tax = estimate?.taxUsd ?? 0;
  const taxPct = estimate?.taxRatePercent ?? 0;
  const total = estimate?.totalUsd ?? subtotal + processingFee + tax;
  const period = estimate?.periodLabel ?? (billingCycle === "yearly" ? "per year" : "per month");

  return (
    <div className="esi-checkout-page">
      <section className="esi-checkout-split__summary" aria-label="Order summary">
        <div className="esi-checkout-split__summary-inner">
          <div className="esi-checkout-split__topbar">
            <Link href="/pricing" className="esi-checkout-split__back" aria-label="Back to pricing">
              ←
            </Link>
            <Link href="/" className="esi-checkout-split__mark">
              <EsiLogoMark size={20} />
            </Link>
          </div>

          <p className="esi-checkout-split__kicker">Subscribe to Esi {tier.label}</p>

          <p className="esi-checkout-split__hero-total">
            <span className="esi-checkout-split__hero-amount">
              ${complimentary ? "0.00" : formatUsd(total)}
            </span>
            {!complimentary ? (
              <span className="esi-checkout-split__hero-period">{period}</span>
            ) : null}
          </p>

          <div className="esi-checkout-split__product-card">
            <div className="esi-checkout-split__product-head">
              <div className="esi-checkout-split__product-brand">
                <EsiLogoMark size={18} />
                <span>Esi {tier.label}</span>
              </div>
              <span className="esi-checkout-split__product-price">${formatUsd(subtotal)}</span>
            </div>
            <p className="esi-checkout-split__product-desc">
              Studio workspace, desktop pairing, and OOO for Rhino.
            </p>
            <p className="esi-checkout-split__product-meta">
              {billingCycle === "yearly" ? priceSub ?? "Billed annually" : "Billed monthly"}
            </p>

            {!complimentary ? (
              <div className="esi-checkout-split__cycle">
                <label className="esi-checkout-split__cycle-label">
                  <input
                    type="checkbox"
                    checked={billingCycle === "yearly"}
                    onChange={(e) => onBillingCycleChange(e.target.checked ? "yearly" : "monthly")}
                  />
                  <span className="esi-checkout-split__cycle-track" aria-hidden />
                  <span>{pricingPage.yearlySavings}</span>
                </label>
                {billingCycle === "yearly" && yearlyEffective != null ? (
                  <span className="esi-checkout-split__cycle-note">${yearlyEffective.toFixed(2)}/mo</span>
                ) : null}
              </div>
            ) : null}
          </div>

          {!complimentary ? (
            <>
              <dl className="esi-checkout-split__breakdown">
                <div>
                  <dt>Subtotal</dt>
                  <dd>${formatUsd(subtotal)}</dd>
                </div>
                {serviceFee > 0 ? (
                  <div>
                    <dt>Service fee</dt>
                    <dd>${formatUsd(serviceFee)}</dd>
                  </div>
                ) : null}
                <div>
                  <dt>Processing fee</dt>
                  <dd>${formatUsd(processingFee)}</dd>
                </div>
                <div>
                  <dt>{taxPct > 0 ? `Tax (${taxPct}%)` : "Tax"}</dt>
                  <dd>${formatUsd(tax)}</dd>
                </div>
                <div className="esi-checkout-split__breakdown-total">
                  <dt>Total due today</dt>
                  <dd>${formatUsd(total)}</dd>
                </div>
              </dl>
              <p className="esi-checkout-split__summary-note">
                Cancel anytime · Secure checkout by Stripe
              </p>
            </>
          ) : null}
        </div>
      </section>

      <section className="esi-checkout-split__payment" aria-label="Checkout">
        <div className="esi-checkout-split__payment-inner">
          <p className="esi-checkout-split__pay-title">
            {step === "invite" ? "Enter your invite code" : "Complete your subscription"}
          </p>

          {upgradeRequired ? (
            <p className="esi-checkout-split__notice">
              Pro is required for Studio and Rhino connect — complete checkout below.
            </p>
          ) : null}

          {canceled ? (
            <p className="esi-checkout-split__notice">Payment was canceled — try again below.</p>
          ) : null}

          {step === "invite" ? (
            <>
              <p className="esi-checkout-split__section-label">Invite code</p>
              <label className="esi-checkout-split__field esi-checkout-split__field--plain">
                <span className="sr-only">Invite code</span>
                <input
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="BETA-XXXX"
                  className="esi-checkout-split__input"
                  autoComplete="off"
                  autoFocus
                />
              </label>

              {validating ? (
                <p className="esi-checkout-split__hint">Checking code…</p>
              ) : valid === false ? (
                <p className="esi-checkout-split__hint">Invalid or used code.</p>
              ) : null}

              <button
                type="button"
                className="esi-checkout-split__submit"
                disabled={!inviteCode.trim() || valid !== true || validating}
                onClick={continueFromInvite}
              >
                Continue
              </button>
            </>
          ) : (
            <>
              <div className="esi-checkout-split__applied">
                <span className="esi-checkout-split__applied-check" aria-hidden>
                  ✓
                </span>
                <span className="esi-checkout-split__applied-text">
                  <span className="esi-checkout-split__applied-label">Invite applied</span>
                  <span className="esi-checkout-split__applied-code">{inviteCode}</span>
                </span>
                <button type="button" className="esi-checkout-split__link-btn" onClick={() => setStep("invite")}>
                  Change
                </button>
              </div>

              {!isLoggedIn ? (
                <p className="esi-checkout-split__signin">
                  <Link href={`/login?next=${encodeURIComponent(checkoutReturnPath())}`}>Sign in</Link> to continue.
                </p>
              ) : complimentary ? (
                <>
                  <p className="esi-checkout-split__section-label">Contact information</p>
                  <label className="esi-checkout-split__field esi-checkout-split__field--plain">
                    <span className="sr-only">Email</span>
                    <input type="email" value={userEmail ?? ""} readOnly className="esi-checkout-split__input" />
                  </label>
                  <button
                    type="button"
                    className="esi-checkout-split__submit"
                    disabled={loading || valid !== true}
                    onClick={pay}
                  >
                    {loading ? "Processing…" : "Activate access"}
                  </button>
                  <p className="esi-checkout-split__legal">Complimentary access — no charge.</p>
                </>
              ) : valid === true ? (
                <PaymentElementPanel
                  publishableKey={publishableKey}
                  inviteCode={inviteCode.trim()}
                  billingCycle={billingCycle}
                  email={userEmail}
                  onBreakdown={setEstimate}
                  onError={setError}
                />
              ) : validating ? (
                <p className="esi-checkout-split__hint">Validating invite code…</p>
              ) : (
                <>
                  <p className="esi-checkout-split__error">
                    This invite code is invalid or has already been used. Enter a different code to continue.
                  </p>
                  <button
                    type="button"
                    className="esi-checkout-split__submit"
                    onClick={() => setStep("invite")}
                  >
                    Use a different code
                  </button>
                </>
              )}
            </>
          )}

          {error ? <p className="esi-checkout-split__error">{error}</p> : null}

          <footer className="esi-checkout-split__stripe">
            <span>
              Powered by <strong>stripe</strong>
            </span>
            <span className="esi-checkout-split__stripe-links">
              <Link href="/legal/terms">Terms</Link>
              <Link href="/legal/privacy">Privacy</Link>
            </span>
          </footer>
        </div>
      </section>
    </div>
  );
}
