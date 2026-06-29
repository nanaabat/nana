"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startProCheckout } from "@/lib/billing/start-pro-checkout";
import {
  COUNTRY_OPTIONS,
  US_STATE_OPTIONS,
  type CheckoutEstimate,
} from "@/lib/billing/checkout-estimate";
import {
  buildCheckoutPath,
  pricingPage,
  pricingTiers,
  tierPriceSubline,
  yearlyEffectiveMonthly,
  type BillingCycle,
} from "@/lib/pricing/tiers";
import { betaProgramCopy, buildBetaProgramPath } from "@/lib/pricing/beta-program";
import { EsiLogoMark } from "@/components/brand/EsiLogo";
import { CheckoutPaymentForm } from "@/components/pricing/CheckoutPaymentForm";

type CheckoutStep = "invite" | "payment";

type CheckoutClientProps = {
  isLoggedIn: boolean;
  userEmail?: string | null;
  initialInviteCode?: string;
  canceled?: boolean;
  billingCycle?: BillingCycle;
  upgradeRequired?: boolean;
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
}: CheckoutClientProps) {
  const router = useRouter();
  const tier = pricingTiers.pro;
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(initialCycle);
  const [step, setStep] = useState<CheckoutStep>(initialInviteCode.trim() ? "payment" : "invite");
  const [inviteCode, setInviteCode] = useState(initialInviteCode.trim().toUpperCase());
  const [complimentary, setComplimentary] = useState(false);
  const [valid, setValid] = useState<boolean | null>(initialInviteCode.trim() ? null : null);
  const [invalidReason, setInvalidReason] = useState<string | null>(null);
  const [validating, setValidating] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [estimate, setEstimate] = useState<CheckoutEstimate | null>(null);
  const [country, setCountry] = useState("US");
  const [region, setRegion] = useState("");
  const [showLocation, setShowLocation] = useState(false);

  useEffect(() => {
    setBillingCycle(initialCycle);
  }, [initialCycle]);

  const priceSub = tierPriceSubline(tier, billingCycle);
  const yearlyEffective =
    tier.monthlyUsd != null ? yearlyEffectiveMonthly(tier.monthlyUsd) : null;

  function syncCheckoutUrl(cycle: BillingCycle, code = inviteCode) {
    const path = buildCheckoutPath({
      cycle,
      invite: code.trim() || undefined,
    });
    router.replace(path, { scroll: false });
  }

  function onBillingCycleChange(cycle: BillingCycle) {
    setBillingCycle(cycle);
    syncCheckoutUrl(cycle);
  }

  const loadEstimate = useCallback(async () => {
    const params = new URLSearchParams({ cycle: billingCycle });
    if (complimentary) params.set("complimentary", "1");
    if (country) params.set("country", country);
    if (region) params.set("region", region);
    try {
      const res = await fetch(`/api/billing/estimate?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setEstimate({
          subtotalUsd: data.subtotalUsd,
          bufferUsd: data.bufferUsd ?? 0,
          bufferPercent: data.bufferPercent ?? 0,
          stripeFeeUsd: data.stripeFeeUsd,
          taxUsd: data.taxUsd,
          taxRatePercent: data.taxRatePercent,
          taxLabel: data.taxLabel,
          jurisdiction: data.jurisdiction,
          chargeableUsd: data.chargeableUsd ?? data.totalUsd,
          totalUsd: data.totalUsd,
          periodLabel: data.periodLabel,
        });
        if (!region && data.detected?.region && country === "US") {
          setRegion(data.detected.region);
        }
      }
    } catch {
      // keep last estimate
    }
  }, [billingCycle, complimentary, country, region]);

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
      cycle: billingCycle,
      invite: inviteCode.trim() || undefined,
    });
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
      const result = await startProCheckout({
        inviteCode: inviteCode.trim(),
        billingCycle,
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
      setError("Network error — try again");
    } finally {
      setLoading(false);
    }
  }

  const total = estimate?.totalUsd ?? 0;

  function inviteCodeErrorMessage(reason: string | null): string {
    switch (reason) {
      case "already_redeemed":
        return "This code has already been used. Request a new one from the beta team.";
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
  const tax = estimate?.taxUsd ?? 0;
  const stripeFee = estimate?.stripeFeeUsd ?? 0;
  const taxPct = estimate?.taxRatePercent ?? 0;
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
                <div>
                  <dt>
                    Tax ({taxPct > 0 ? `${taxPct}%` : "0%"})
                    <button
                      type="button"
                      className="esi-checkout-split__tax-edit"
                      onClick={() => setShowLocation((v) => !v)}
                      aria-label="Change tax location"
                    >
                      ⓘ
                    </button>
                  </dt>
                  <dd>${formatUsd(tax)}</dd>
                </div>
                <div className="esi-checkout-split__breakdown-total">
                  <dt>Total due today</dt>
                  <dd>${formatUsd(total)}</dd>
                </div>
              </dl>

              {showLocation ? (
                <div className="esi-checkout-split__location-panel">
                  <label className="esi-checkout-split__location-field">
                    <span>Country</span>
                    <select
                      className="esi-checkout-split__location-select"
                      value={country}
                      onChange={(e) => {
                        setCountry(e.target.value);
                        if (e.target.value !== "US") setRegion("");
                      }}
                    >
                      {COUNTRY_OPTIONS.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  {country === "US" ? (
                    <label className="esi-checkout-split__location-field">
                      <span>State</span>
                      <select
                        className="esi-checkout-split__location-select"
                        value={region}
                        onChange={(e) => setRegion(e.target.value)}
                      >
                        <option value="">Auto-detect</option>
                        {US_STATE_OPTIONS.map((s) => (
                          <option key={s.code} value={s.code}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}
                  {estimate.taxLabel ? (
                    <p className="esi-checkout-split__location-note">{estimate.taxLabel}</p>
                  ) : null}
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      </section>

      <section className="esi-checkout-split__payment" aria-label="Checkout">
        <div className="esi-checkout-split__payment-inner">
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
              ) : null}

              <p className="esi-checkout-split__beta-apply">
                {betaProgramCopy.noCodeLabel}{" "}
                <Link href={buildBetaProgramPath()}>{betaProgramCopy.noCodeApplyCta} →</Link>
              </p>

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
              <p className="esi-checkout-split__section-label">Invite code</p>
              <div className="esi-checkout-split__method-card">
                <div className="esi-checkout-split__method-row">
                  <span className="esi-checkout-split__method-radio" aria-hidden />
                  <span className="esi-checkout-split__method-name">{inviteCode}</span>
                  <button type="button" className="esi-checkout-split__link-btn" onClick={() => setStep("invite")}>
                    Change
                  </button>
                </div>
              </div>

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
                  <Link href={`/login?next=${encodeURIComponent(checkoutReturnPath())}`}>Sign in</Link> to continue.
                </p>
              )}

              {!complimentary && isLoggedIn ? (
                <>
                  <p className="esi-checkout-split__section-label">Payment method</p>
                  <CheckoutPaymentForm
                    inviteCode={inviteCode.trim()}
                    billingCycle={billingCycle}
                    country={country}
                    region={region}
                    onError={setError}
                  />
                </>
              ) : null}

              {complimentary || !isLoggedIn ? (
                <button
                  type="button"
                  className="esi-checkout-split__submit"
                  disabled={loading || valid !== true}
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
                  ? "Complimentary access — no charge."
                  : "By subscribing, you authorize Esi to charge you according to the terms until you cancel."}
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
