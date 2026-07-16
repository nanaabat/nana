"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startProCheckout } from "@/lib/billing/start-pro-checkout";
import { type CheckoutEstimate } from "@/lib/billing/checkout-estimate";
import {
  buildCheckoutPath,
  pricingPage,
  pricingTiers,
  tierPriceSubline,
  yearlyEffectiveMonthly,
  type BillingCycle,
  type CheckoutProduct,
} from "@/lib/pricing/tiers";
import { EsiLogoMark } from "@/components/brand/EsiLogo";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";
import { CheckoutPaymentForm } from "@/components/pricing/CheckoutPaymentForm";
import { BEGIN_PATH } from "@/lib/auth/returning-visitor";

type CheckoutStep = "invite" | "payment";

type CheckoutClientProps = {
  isLoggedIn: boolean;
  userEmail?: string | null;
  initialInviteCode?: string;
  canceled?: boolean;
  billingCycle?: BillingCycle;
  upgradeRequired?: boolean;
  /** Individual GOS uses the same checkout chrome as Beta Test with GOS list price. */
  product?: CheckoutProduct;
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
  product = "beta-test",
}: CheckoutClientProps) {
  const router = useRouter();
  const isGos = product === "gos";
  const isTeamsCore = product === "teams-core";
  const isPayOnly = isGos || isTeamsCore;
  const tier = pricingTiers[isTeamsCore ? "teams-core" : isGos ? "gos" : "beta-test"];
  const productTitle = isTeamsCore ? "Teams Core" : tier.label;
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(
    isPayOnly ? "monthly" : initialCycle
  );
  const [step, setStep] = useState<CheckoutStep>("payment");
  // GOS / Teams Core are pay-only; never surface invite codes on these paths.
  const [inviteCode, setInviteCode] = useState(
    isPayOnly ? "" : initialInviteCode.trim().toUpperCase()
  );
  const [complimentary, setComplimentary] = useState(false);
  const [valid, setValid] = useState<boolean | null>(initialInviteCode.trim() ? null : null);
  const [invalidReason, setInvalidReason] = useState<string | null>(null);
  const [validating, setValidating] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [estimate, setEstimate] = useState<CheckoutEstimate | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  useEffect(() => {
    setBillingCycle(initialCycle);
  }, [initialCycle]);

  const priceSub = tierPriceSubline(tier, billingCycle);
  const yearlyEffective =
    tier.monthlyUsd != null ? yearlyEffectiveMonthly(tier.monthlyUsd) : null;

  function syncCheckoutUrl(cycle: BillingCycle, code = inviteCode) {
    const path = buildCheckoutPath({
      product: isPayOnly ? product : undefined,
      cycle: isPayOnly ? "monthly" : cycle,
      invite: isPayOnly ? undefined : code.trim() || undefined,
    });
    router.replace(path, { scroll: false });
  }

  function onBillingCycleChange(cycle: BillingCycle) {
    if (isPayOnly) return;
    setBillingCycle(cycle);
    syncCheckoutUrl(cycle);
  }

  const loadEstimate = useCallback(async () => {
    const params = new URLSearchParams({
      cycle: isPayOnly ? "monthly" : billingCycle,
    });
    if (isPayOnly) params.set("product", product);
    if (complimentary) params.set("complimentary", "1");
    try {
      const res = await fetch(`/api/billing/estimate?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setEstimate({
          subtotalUsd: data.subtotalUsd,
          bufferUsd: data.bufferUsd ?? 0,
          bufferPercent: data.bufferPercent ?? 0,
          stripeFeeUsd: data.stripeFeeUsd,
          taxUsd: 0,
          taxRatePercent: 0,
          taxLabel: "",
          jurisdiction: data.jurisdiction,
          chargeableUsd: data.chargeableUsd ?? data.totalUsd,
          totalUsd: data.totalUsd,
          periodLabel: data.periodLabel,
        });
      }
    } catch {
      // keep last estimate
    }
  }, [billingCycle, complimentary, isPayOnly, product]);

  useEffect(() => {
    void loadEstimate();
  }, [loadEstimate]);

  useEffect(() => {
    if (!inviteCode.trim()) {
      setValid(null);
      setInvalidReason(null);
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
        if (!data.valid) {
          setInvalidReason(typeof data.reason === "string" ? data.reason : "invalid");
        } else {
          setInvalidReason(null);
        }
      } catch {
        setValid(false);
        setInvalidReason("invalid");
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
    return buildCheckoutPath({
      product: isPayOnly ? product : undefined,
      cycle: isPayOnly ? "monthly" : billingCycle,
      invite: isPayOnly ? undefined : inviteCode.trim() || undefined,
    });
  }

  function continueFromInvite() {
    if (inviteCode.trim() && valid !== true) {
      setError("Enter a valid invite code, or clear the field to continue without one");
      return;
    }
    setError(null);
    setStep("payment");
    syncCheckoutUrl(billingCycle);
  }

  async function pay() {
    if (!isPayOnly && inviteCode.trim() && valid !== true) {
      setError("Enter a valid invite code, or clear the field to continue without one");
      setStep("invite");
      return;
    }

    if (!acceptedTerms) {
      setError("Accept the Terms and Privacy Policy to continue.");
      return;
    }

    if (!isLoggedIn) {
      router.push(`${BEGIN_PATH}?next=${encodeURIComponent(checkoutReturnPath())}`);
      return;
    }

    setError(null);
    setLoading(true);
    try {
      await fetch("/api/legal/accept", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accepted: true,
          source: "checkout",
          email: userEmail ?? undefined,
          docs: ["terms", "privacy"],
        }),
      }).catch(() => undefined);

      const result = await startProCheckout({
        inviteCode: isPayOnly ? undefined : inviteCode.trim() || undefined,
        billingCycle: isPayOnly ? "monthly" : billingCycle,
        product,
      });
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
      setError("Network error. Try again");
    } finally {
      setLoading(false);
    }
  }

  const total = estimate?.totalUsd ?? 0;

  function inviteCodeErrorMessage(reason: string | null): string {
    switch (reason) {
      case "already_redeemed":
        return "This code has already been used. Request a new one from the beta team.";
      case "expired":
        return "This invite code expired before checkout. Ask the beta team to resend your invite.";
      case "revoked":
        return "This code is no longer active.";
      case "not_configured":
        return "Invite validation is not configured on this server yet.";
      case "missing":
        return "Enter your invite code.";
      default:
        return "Invalid invite code.";
    }
  }
  const subtotal = estimate?.subtotalUsd ?? 0;
  const bufferUsd = estimate?.bufferUsd ?? 0;
  const bufferPct = estimate?.bufferPercent ?? 0;
  const stripeFee = estimate?.stripeFeeUsd ?? 0;
  const period = estimate?.periodLabel ?? (billingCycle === "yearly" ? "per year" : "per month");

  return (
    <div className="esi-checkout-page">
      <section className="esi-checkout-split__summary" aria-label="Order summary">
        <div className="esi-checkout-split__summary-inner">
          <div className="esi-checkout-split__topbar">
            <Link href="/pricing" className="esi-checkout-split__back" aria-label="Back to pricing">
              ←
            </Link>
            <EsiHomeLink className="esi-checkout-split__mark">
              <EsiLogoMark size={20} />
            </EsiHomeLink>
          </div>

          <p className="esi-checkout-split__kicker">Subscribe to Esi {productTitle}</p>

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
                <span>Esi {productTitle}</span>
              </div>
              <span className="esi-checkout-split__product-price">
                ${formatUsd(subtotal)}
                {tier.perUser ? "/user" : ""}
              </span>
            </div>
            <p className="esi-checkout-split__product-desc">
              {isTeamsCore
                ? "GOS for the studio. Team collaboration on shared timelines. Billed monthly per user."
                : isGos
                  ? "Geometry Object Store. Seal, store, and restore CAD sheets. No invite code required."
                  : "Public Beta Test with GOS included. Seal, store, and restore CAD sheets. No invite code required."}
            </p>
            <p className="esi-checkout-split__product-meta">
              {billingCycle === "yearly"
                ? priceSub ?? "Billed annually"
                : isTeamsCore
                  ? "Billed monthly per user"
                  : "Billed monthly"}
            </p>

            {!complimentary && !isPayOnly ? (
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

          {!complimentary && estimate ? (
            <>
              <dl className="esi-checkout-split__breakdown">
                <div>
                  <dt>Subtotal</dt>
                  <dd>${formatUsd(subtotal)}</dd>
                </div>
                {bufferUsd > 0 ? (
                  <div>
                    <dt>Service fee ({bufferPct}%)</dt>
                    <dd>${formatUsd(bufferUsd)}</dd>
                  </div>
                ) : null}
                <div>
                  <dt>Processing</dt>
                  <dd>${formatUsd(stripeFee)}</dd>
                </div>
                <div className="esi-checkout-split__breakdown-total">
                  <dt>Total due today</dt>
                  <dd>${formatUsd(total)}</dd>
                </div>
              </dl>
            </>
          ) : null}
        </div>
      </section>

      <section className="esi-checkout-split__payment" aria-label="Checkout">
        <div className="esi-checkout-split__payment-inner">
          {upgradeRequired ? (
            <p className="esi-checkout-split__notice">
              {isTeamsCore
                ? "Teams Core includes GOS for the studio. Complete checkout below."
                : isGos
                  ? "GOS is required for Seal and paid CAD memory. Complete checkout below."
                  : "Beta Test with GOS is required for paid workspace actions. Complete checkout below."}
            </p>
          ) : null}

          {canceled ? (
            <p className="esi-checkout-split__notice">Payment was canceled. Try again below.</p>
          ) : null}

          {step === "invite" && !isPayOnly ? (
            <>
              <p className="esi-checkout-split__section-label">Invite code (optional)</p>
              <label className="esi-checkout-split__field esi-checkout-split__field--plain">
                <span className="sr-only">Invite code (optional)</span>
                <input
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="ESI-XXXXX-XXXXX-XXXXX"
                  className="esi-checkout-split__input"
                  autoComplete="off"
                  autoFocus
                />
              </label>

              {validating ? (
                <p className="esi-checkout-split__hint">Checking code…</p>
              ) : valid === false ? (
                <p className="esi-checkout-split__hint">{inviteCodeErrorMessage(invalidReason)}</p>
              ) : (
                <p className="esi-checkout-split__hint">
                  Leave blank for public Beta Test / GOS. Pay monthly with no invite.
                </p>
              )}

              <button
                type="button"
                className="esi-checkout-split__submit"
                disabled={Boolean(inviteCode.trim()) && (valid !== true || validating)}
                onClick={continueFromInvite}
              >
                Continue
              </button>
            </>
          ) : (
            <>
              {!isPayOnly ? (
                <>
                  <p className="esi-checkout-split__section-label">Access</p>
                  <div className="esi-checkout-split__method-card">
                    <div className="esi-checkout-split__method-row">
                      <span className="esi-checkout-split__method-radio" aria-hidden />
                      <span className="esi-checkout-split__method-name">
                        {inviteCode.trim() ? inviteCode : "Public Beta Test (no invite)"}
                      </span>
                      <button
                        type="button"
                        className="esi-checkout-split__link-btn"
                        onClick={() => setStep("invite")}
                      >
                        {inviteCode.trim() ? "Change" : "Add code"}
                      </button>
                    </div>
                  </div>
                </>
              ) : null}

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
                  <Link href={`${BEGIN_PATH}?next=${encodeURIComponent(checkoutReturnPath())}`}>
                    Get started
                  </Link>{" "}
                  or <Link href={`/login?redirect=${encodeURIComponent(checkoutReturnPath())}`}>Sign in</Link> to
                  continue.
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
                  I accept the <Link href="/legal/terms">Terms</Link> and{" "}
                  <Link href="/legal/privacy">Privacy Policy</Link>
                  {!complimentary
                    ? isTeamsCore
                      ? " (including Teams Core billing and cancellation)"
                      : isGos
                        ? " (including GOS billing and cancellation)"
                        : " (including Echo beta, billing, and cancellation)"
                    : ""}
                  .
                </span>
              </label>

              {!complimentary && isLoggedIn ? (
                <>
                  <p className="esi-checkout-split__section-label">Payment method</p>
                  <CheckoutPaymentForm
                    inviteCode={inviteCode.trim()}
                    billingCycle={isPayOnly ? "monthly" : billingCycle}
                    product={product}
                    country="US"
                    region=""
                    userEmail={userEmail}
                    termsAccepted={acceptedTerms}
                    onError={setError}
                    onRequestHostedCheckout={() => void pay()}
                  />
                </>
              ) : null}

              {complimentary || !isLoggedIn ? (
                <button
                  type="button"
                  className="esi-checkout-split__submit"
                  disabled={loading || valid !== true || !acceptedTerms}
                  onClick={pay}
                >
                  {loading
                    ? "Processing…"
                    : complimentary
                      ? "Activate access"
                      : "Sign in & subscribe"}
                </button>
              ) : null}

              <p className="esi-checkout-split__legal">
                {complimentary
                  ? "Complimentary access. No charge. We keep a record of your acceptance."
                  : "We keep a record of Terms acceptance for each subscription."}
              </p>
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
