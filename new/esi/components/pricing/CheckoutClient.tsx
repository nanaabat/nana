"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startProCheckout } from "@/lib/billing/start-pro-checkout";
import { type CheckoutEstimate } from "@/lib/billing/checkout-estimate";
import {
  buildCheckoutPath,
  pricingTiers,
  type CheckoutProduct,
} from "@/lib/pricing/tiers";
import {
  checkoutDescriptionForProduct,
  checkoutProductRequiresInvite,
  invitePrefixForCheckoutProduct,
  isPayOnlyCheckoutProduct,
  isTeamsCheckoutProduct,
  normalizeCheckoutProduct,
  tierIdForCheckoutProduct,
} from "@/lib/pricing/checkout-product";
import { getIndividualPlan, isIndividualPlanId } from "@/lib/pricing/individual-plans";
import { getTeamsPlan } from "@/lib/pricing/teams-plans";
import { buildWaitlistPath } from "@/lib/pricing/waitlist-content";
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
  billingCycle?: "monthly" | "yearly";
  upgradeRequired?: boolean;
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
  upgradeRequired = false,
  product: rawProduct = "pro",
}: CheckoutClientProps) {
  const router = useRouter();
  const product = normalizeCheckoutProduct(rawProduct);
  const isTeams = isTeamsCheckoutProduct(product);
  const isPayOnly = isPayOnlyCheckoutProduct(product);
  const requiresInvite = checkoutProductRequiresInvite(product);
  const tierId = tierIdForCheckoutProduct(product);
  const tier = pricingTiers[tierId];
  const individual = isIndividualPlanId(product) ? getIndividualPlan(product) : null;
  const teamsPlan = isTeams ? getTeamsPlan(product) : null;
  const productTitle = teamsPlan?.label ?? tier.label;
  const invitePrefix = invitePrefixForCheckoutProduct(product);
  const waitlistHref = requiresInvite ? buildWaitlistPath(tierId) : null;

  const [step, setStep] = useState<CheckoutStep>(
    requiresInvite && !initialInviteCode.trim() ? "invite" : "payment"
  );
  const [inviteCode, setInviteCode] = useState(
    isPayOnly ? "" : initialInviteCode.trim().toUpperCase()
  );
  const [complimentary, setComplimentary] = useState(false);
  const [firstMonthFree, setFirstMonthFree] = useState(false);
  const [valid, setValid] = useState<boolean | null>(initialInviteCode.trim() ? null : null);
  const [invalidReason, setInvalidReason] = useState<string | null>(null);
  const [validating, setValidating] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [estimate, setEstimate] = useState<CheckoutEstimate | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  function syncCheckoutUrl(code = inviteCode) {
    const path = buildCheckoutPath({
      product,
      cycle: "monthly",
      invite: isPayOnly ? undefined : code.trim() || undefined,
    });
    router.replace(path, { scroll: false });
  }

  const loadEstimate = useCallback(async () => {
    const params = new URLSearchParams({ cycle: "monthly", product });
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
  }, [complimentary, product]);

  useEffect(() => {
    void loadEstimate();
  }, [loadEstimate]);

  useEffect(() => {
    if (!inviteCode.trim()) {
      setValid(null);
      setInvalidReason(null);
      setComplimentary(false);
      setFirstMonthFree(false);
      return;
    }

    setValidating(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/invite/validate?code=${encodeURIComponent(inviteCode.trim())}&product=${encodeURIComponent(product)}`
        );
        const data = await res.json();
        setValid(Boolean(data.valid));
        setComplimentary(Boolean(data.complimentary));
        setFirstMonthFree(Boolean(data.first_month_free));
        if (!data.valid) {
          setInvalidReason(typeof data.reason === "string" ? data.reason : "invalid");
        } else {
          setInvalidReason(null);
        }
      } catch {
        setValid(false);
        setInvalidReason("invalid");
        setComplimentary(false);
        setFirstMonthFree(false);
      } finally {
        setValidating(false);
      }
    }, 400);

    return () => clearTimeout(t);
  }, [inviteCode, product]);

  useEffect(() => {
    if (requiresInvite && initialInviteCode.trim() && valid === true) {
      setStep("payment");
    }
  }, [initialInviteCode, requiresInvite, valid]);

  function checkoutReturnPath(): string {
    return buildCheckoutPath({
      product,
      cycle: "monthly",
      invite: isPayOnly ? undefined : inviteCode.trim() || undefined,
    });
  }

  function continueFromInvite() {
    if (requiresInvite && !inviteCode.trim()) {
      setError("Enter a valid invite code to continue");
      return;
    }
    if (inviteCode.trim() && valid !== true) {
      setError("Enter a valid invite code to continue");
      return;
    }
    setError(null);
    setStep("payment");
    syncCheckoutUrl();
  }

  async function pay() {
    if (requiresInvite && (!inviteCode.trim() || valid !== true)) {
      setError("Enter a valid invite code to continue");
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
        billingCycle: "monthly",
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
        return "This code has already been used. Request a new one.";
      case "expired":
        return "This invite code expired before checkout. Ask for a new invite.";
      case "revoked":
        return "This code is no longer active.";
      case "not_configured":
        return "Invite validation is not configured on this server yet.";
      case "missing":
        return "Enter your invite code.";
      case "wrong_tier":
        return "This invite code is for a different plan.";
      default:
        return "Invalid invite code.";
    }
  }
  const subtotal = estimate?.subtotalUsd ?? 0;
  const bufferUsd = estimate?.bufferUsd ?? 0;
  const bufferPct = estimate?.bufferPercent ?? 0;
  const stripeFee = estimate?.stripeFeeUsd ?? 0;
  const period = estimate?.periodLabel ?? "per month";
  const showFeeBreakdown = bufferUsd > 0 || stripeFee > 0;
  const productDesc =
    checkoutDescriptionForProduct(product) ??
    individual?.checkoutDescription ??
    tier.features[0] ??
    "";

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
              ${complimentary || firstMonthFree ? "0.00" : formatUsd(total)}
            </span>
            {!complimentary ? (
              <span className="esi-checkout-split__hero-period">
                {firstMonthFree ? "due today · then " + period : period}
              </span>
            ) : null}
          </p>
          {firstMonthFree && !complimentary ? (
            <p className="esi-checkout-split__product-meta">
              First month free with this invite. Card required; billing starts after 30 days at $
              {formatUsd(subtotal)}/mo.
            </p>
          ) : null}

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
            <p className="esi-checkout-split__product-desc">{productDesc}</p>
            <p className="esi-checkout-split__product-meta">
              {product === "teams-premium-pack5"
                ? "5 seats · Core Plus · $300/mo total · invite teammates after pay"
                : isTeams
                  ? "Billed monthly per user"
                  : "Billed monthly"}
            </p>
          </div>

          {!complimentary && estimate ? (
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
              {stripeFee > 0 ? (
                <div>
                  <dt>Processing</dt>
                  <dd>${formatUsd(stripeFee)}</dd>
                </div>
              ) : null}
              {!showFeeBreakdown ? (
                <div>
                  <dt>Taxes & fees</dt>
                  <dd>$0.00</dd>
                </div>
              ) : null}
              <div className="esi-checkout-split__breakdown-total">
                <dt>Total due today</dt>
                <dd>${firstMonthFree ? "0.00" : formatUsd(total)}</dd>
              </div>
              {firstMonthFree ? (
                <div>
                  <dt>Then monthly</dt>
                  <dd>${formatUsd(total)}</dd>
                </div>
              ) : null}
            </dl>
          ) : null}
        </div>
      </section>

      <section className="esi-checkout-split__payment" aria-label="Checkout">
        <div className="esi-checkout-split__payment-inner">
          {upgradeRequired ? (
            <p className="esi-checkout-split__notice">
              {isTeams
                ? `${productTitle} requires an invite code. Enter it to continue, or join the waitlist.`
                : requiresInvite
                  ? `${productTitle} requires an invite code. Enter it to continue.`
                  : "Pro includes GOS for Seal and paid CAD memory. Complete checkout below."}
            </p>
          ) : null}

          {canceled ? (
            <p className="esi-checkout-split__notice">Payment was canceled. Try again below.</p>
          ) : null}

          {step === "invite" && requiresInvite ? (
            <>
              <p className="esi-checkout-split__section-label">Invite code</p>
              <label className="esi-checkout-split__field esi-checkout-split__field--plain">
                <span className="sr-only">Invite code</span>
                <input
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder={`${invitePrefix}-XXXXX-XXXXX-XXXXX`}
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
                  A valid {productTitle} invite is required. No code, no checkout.
                </p>
              )}

              {waitlistHref ? (
                <p className="esi-checkout-split__hint">
                  No code?{" "}
                  <Link href={waitlistHref}>Join the {productTitle} waitlist</Link>
                </p>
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
              {requiresInvite ? (
                <>
                  <p className="esi-checkout-split__section-label">Access</p>
                  <div className="esi-checkout-split__method-card">
                    <div className="esi-checkout-split__method-row">
                      <span className="esi-checkout-split__method-radio" aria-hidden />
                      <span className="esi-checkout-split__method-name">{inviteCode.trim()}</span>
                      <button
                        type="button"
                        className="esi-checkout-split__link-btn"
                        onClick={() => setStep("invite")}
                      >
                        Change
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
                    ? ` (including ${productTitle} billing and cancellation)`
                    : ""}
                  .
                </span>
              </label>

              {!complimentary && isLoggedIn && (!requiresInvite || valid === true) ? (
                <>
                  <p className="esi-checkout-split__section-label">Payment method</p>
                  <CheckoutPaymentForm
                    inviteCode={inviteCode.trim()}
                    billingCycle="monthly"
                    product={product}
                    country="US"
                    region=""
                    userEmail={userEmail}
                    termsAccepted={acceptedTerms}
                    firstMonthFree={firstMonthFree}
                    onError={setError}
                    onRequestHostedCheckout={
                      isTeams ? () => void pay() : undefined
                    }
                  />
                </>
              ) : null}

              {complimentary || !isLoggedIn ? (
                <button
                  type="button"
                  className="esi-checkout-split__submit"
                  disabled={
                    loading ||
                    !acceptedTerms ||
                    (requiresInvite && valid !== true)
                  }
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
                  : firstMonthFree
                    ? "First month free. Your card is saved and charged after the trial unless you cancel. We keep a record of Terms acceptance."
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
