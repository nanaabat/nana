"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { loadStripe, type StripeElementsOptions } from "@stripe/stripe-js";
import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import type { BillingCycle } from "@/lib/pricing/tiers";

const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "";

type CheckoutPaymentFormProps = {
  inviteCode: string;
  billingCycle: BillingCycle;
  country: string;
  region: string;
  userEmail?: string | null;
  onError: (message: string) => void;
  onRequestHostedCheckout?: () => void;
};

function PaymentFormInner({
  userEmail,
  onError,
  onRequestHostedCheckout,
}: {
  userEmail?: string | null;
  onError: (message: string) => void;
  onRequestHostedCheckout?: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;

    setSubmitting(true);
    const returnUrl = `${window.location.origin}/billing?checkout=success`;
    const { error } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: returnUrl,
        ...(userEmail
          ? {
              payment_method_data: {
                billing_details: { email: userEmail },
              },
            }
          : {}),
      },
    });

    if (error) {
      onError(error.message ?? "Payment failed");
      setSubmitting(false);
    }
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
        disabled={!stripe || submitting}
      >
        {submitting ? "Processing…" : "Subscribe"}
      </button>
      {onRequestHostedCheckout ? (
        <button
          type="button"
          className="esi-checkout-split__submit esi-checkout-split__submit--outline"
          disabled={submitting}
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
  onError,
  onRequestHostedCheckout,
}: CheckoutPaymentFormProps) {
  const [clientSecret, setClientSecret] = useState<string | null>(null);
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

    // Live publishable key must be used for tryesi.com real-card checkout.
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
      try {
        const res = await fetch("/api/billing/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            invite_code: inviteCode,
            billing_cycle: billingCycle,
            ui_mode: "elements",
            address: {
              country,
              state: region || undefined,
            },
          }),
        });
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          onError(data.message ?? data.error ?? "Could not load payment form");
          return;
        }
        if (data.client_secret) {
          setClientSecret(data.client_secret);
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
  }, [inviteCode, billingCycle, country, region, onError]);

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
        onError={onError}
        onRequestHostedCheckout={onRequestHostedCheckout}
      />
    </Elements>
  );
}
