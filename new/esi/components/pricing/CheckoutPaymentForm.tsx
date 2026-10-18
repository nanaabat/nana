"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { loadStripe, type StripeElementsOptions } from "@stripe/stripe-js";
import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import type { BillingCycle, CheckoutProduct } from "@/lib/pricing/tiers";

const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "";

type CheckoutPaymentFormProps = {
  inviteCode: string;
  billingCycle: BillingCycle;
  country: string;
  region: string;
  userEmail?: string | null;
  termsAccepted?: boolean;
  product?: CheckoutProduct;
  firstMonthFree?: boolean;
  /** When set, this form charges that endpoint instead of Individual Pro checkout. */
  intentPath?: string;
  intentPayload?: Record<string, unknown>;
  successPath?: string;
  onError: (message: string) => void;
  onRequestHostedCheckout?: () => void;
};

function successPathForProduct(product: CheckoutProduct): string {
  if (product === "teams-core") return "/account/plan?checkout=success&product=teams-core";
  if (product === "teams-beta-core") {
    return "/account/plan?checkout=success&product=teams-beta-core";
  }
  if (product === "teams-premium") {
    return "/account/plan?checkout=success&product=teams-premium";
  }
  if (product === "teams-premium-pack5") {
    return "/account/members?checkout=success&product=teams-premium-pack5";
  }
  if (product === "gos") return "/account/plan?checkout=success&product=pro";
  if (product === "beta-test") return "/account/plan?checkout=success&product=pro-beta";
  return `/account/plan?checkout=success&product=${encodeURIComponent(product)}`;
}

function PaymentFormInner({
  userEmail,
  subscriptionId,
  termsAccepted = true,
  successPath,
  collectionMode,
  firstMonthFree,
  onError,
  onRequestHostedCheckout,
}: {
  userEmail?: string | null;
  subscriptionId?: string | null;
  termsAccepted?: boolean;
  successPath: string;
  collectionMode: "payment" | "setup";
  firstMonthFree: boolean;
  onError: (message: string) => void;
  onRequestHostedCheckout?: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  async function recordCheckoutAcceptance() {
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
  }

  async function fulfillAndGo() {
    try {
      await fetch("/api/billing/fulfill", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscription_id: subscriptionId || undefined,
        }),
      });
    } catch {
      // plan page will poll / fulfill again
    }
    router.push(successPath);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;
    if (!termsAccepted) {
      onError("Accept the Terms and Privacy Policy to continue.");
      return;
    }

    setSubmitting(true);
    await recordCheckoutAcceptance();
    const returnUrl = `${window.location.origin}${successPath}`;
    const billingDetails = userEmail
      ? {
          payment_method_data: {
            billing_details: { email: userEmail },
          },
        }
      : {};

    if (collectionMode === "setup") {
      const { error, setupIntent } = await stripe.confirmSetup({
        elements,
        confirmParams: {
          return_url: returnUrl,
          ...billingDetails,
        },
        redirect: "if_required",
      });

      if (error) {
        onError(error.message ?? "Could not save card");
        setSubmitting(false);
        return;
      }

      if (
        setupIntent?.status === "succeeded" ||
        setupIntent?.status === "processing"
      ) {
        await fulfillAndGo();
        return;
      }

      setSubmitting(false);
      return;
    }

    const { error, paymentIntent } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: returnUrl,
        ...billingDetails,
      },
      redirect: "if_required",
    });

    if (error) {
      onError(error.message ?? "Payment failed");
      setSubmitting(false);
      return;
    }

    // Frictionless cards may succeed without a redirect fulfill then unlock.
    if (paymentIntent?.status === "succeeded" || paymentIntent?.status === "processing") {
      await fulfillAndGo();
      return;
    }

    setSubmitting(false);
  }

  return (
    <form onSubmit={handleSubmit} className="esi-payment-element">
      <PaymentElement
        options={{
          layout: { type: "tabs", defaultCollapsed: false },
          wallets: { applePay: "never", googlePay: "never" },
          paymentMethodOrder: ["card"],
          fields: {
            billingDetails: {
              email: "never",
            },
          },
        }}
      />
      <button
        type="submit"
        className="esi-checkout-split__submit"
        disabled={!stripe || submitting || !termsAccepted}
      >
        {submitting
          ? "Processing…"
          : firstMonthFree
            ? "Start free month"
            : "Subscribe"}
      </button>
      {onRequestHostedCheckout ? (
        <button
          type="button"
          className="esi-checkout-split__submit esi-checkout-split__submit--outline"
          disabled={submitting || !termsAccepted}
          onClick={onRequestHostedCheckout}
        >
          Pay securely on Stripe instead
        </button>
      ) : null}
    </form>
  );
}

export function CheckoutPaymentForm({
  inviteCode,
  billingCycle,
  country,
  region,
  userEmail,
  termsAccepted = true,
  product = "pro",
  firstMonthFree = false,
  intentPath,
  intentPayload,
  successPath: successPathOverride,
  onError,
  onRequestHostedCheckout,
}: CheckoutPaymentFormProps) {
  const successPath = successPathOverride || successPathForProduct(product);
  const intentKey = intentPayload ? JSON.stringify(intentPayload) : "";
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [subscriptionId, setSubscriptionId] = useState<string | null>(null);
  const [collectionMode, setCollectionMode] = useState<"payment" | "setup">("payment");
  const [loading, setLoading] = useState(true);
  const stripePromise = useMemo(
    () => (publishableKey ? loadStripe(publishableKey) : null),
    []
  );

  useEffect(() => {
    if (!publishableKey) {
      onError("Stripe is not configured on this server");
      setLoading(false);
      return;
    }

    if (
      typeof window !== "undefined" &&
      /\.tryesi\.com$|^tryesi\.com$/i.test(window.location.hostname) &&
      !publishableKey.startsWith("pk_live")
    ) {
      onError("Production checkout requires live Stripe keys");
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function createIntent() {
      setLoading(true);
      setClientSecret(null);
      setSubscriptionId(null);
      setCollectionMode("payment");
      try {
        const res = await fetch(intentPath || "/api/billing/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            intentPath
              ? intentPayload
              : {
                  invite_code: inviteCode,
                  billing_cycle: billingCycle,
                  product,
                  ui_mode: "elements",
                  address: {
                    country,
                    state: region || undefined,
                  },
                },
          ),
        });
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          onError(data.message ?? data.error ?? "Could not load payment form");
          return;
        }
        if (data.client_secret) {
          setClientSecret(data.client_secret);
          setSubscriptionId(
            typeof data.subscription_id === "string" ? data.subscription_id : null
          );
          setCollectionMode(data.collection_mode === "setup" ? "setup" : "payment");
        } else {
          onError("Payment form unavailable");
        }
      } catch {
        if (!cancelled) onError("Network error loading payment form");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void createIntent();
    return () => {
      cancelled = true;
    };
  }, [inviteCode, billingCycle, country, region, product, onError, intentPath, intentKey, intentPayload]);

  if (!publishableKey) {
    return (
      <p className="esi-checkout-split__hint">Stripe publishable key is missing.</p>
    );
  }

  if (loading) {
    return <p className="esi-checkout-split__hint">Loading payment form…</p>;
  }

  if (!clientSecret || !stripePromise) {
    return onRequestHostedCheckout ? (
      <div className="esi-payment-element esi-payment-element--fallback">
        <p className="esi-checkout-split__hint">
          Inline card form unavailable. Continue on Stripe&apos;s secure checkout.
        </p>
        <button
          type="button"
          className="esi-checkout-split__submit"
          onClick={onRequestHostedCheckout}
        >
          Continue to Stripe
        </button>
      </div>
    ) : null;
  }

  const options: StripeElementsOptions = {
    clientSecret,
    appearance: {
      theme: "stripe",
      variables: {
        colorPrimary: "#111111",
        borderRadius: "10px",
      },
    },
  };

  return (
    <Elements stripe={stripePromise} options={options}>
      <PaymentFormInner
        userEmail={userEmail}
        subscriptionId={subscriptionId}
        termsAccepted={termsAccepted}
        successPath={successPath}
        collectionMode={collectionMode}
        firstMonthFree={firstMonthFree || collectionMode === "setup"}
        onError={onError}
        onRequestHostedCheckout={onRequestHostedCheckout}
      />
    </Elements>
  );
}
