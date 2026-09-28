"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { loadStripe, type StripeElementsOptions } from "@stripe/stripe-js";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { DOUD_CAMPUS_STUDENT_PRICE_USD } from "@/lib/doud-campus/program";

const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "";
const SUCCESS_PATH = "/doudcampus?checkout=success";

function PayForm({
  email,
  subscriptionId,
}: {
  email: string;
  subscriptionId: string | null;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const price = DOUD_CAMPUS_STUDENT_PRICE_USD.toFixed(2);

  async function fulfill() {
    await fetch("/api/billing/fulfill", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subscription_id: subscriptionId || undefined }),
    }).catch(() => undefined);
    router.push(SUCCESS_PATH);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!stripe || !elements) return;
    setSubmitting(true);
    setError(null);
    const { error: payError, paymentIntent } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: `${window.location.origin}${SUCCESS_PATH}`,
        payment_method_data: { billing_details: { email } },
      },
      redirect: "if_required",
    });
    if (payError) {
      setError(payError.message ?? "Payment failed.");
      setSubmitting(false);
      return;
    }
    if (paymentIntent?.status === "succeeded" || paymentIntent?.status === "processing") {
      await fulfill();
      return;
    }
    setSubmitting(false);
  }

  return (
    <form className="esi-payment-element" onSubmit={(event) => void onSubmit(event)}>
      <PaymentElement
        options={{
          layout: { type: "tabs", defaultCollapsed: false },
          wallets: { applePay: "never", googlePay: "never" },
          paymentMethodOrder: ["card"],
          fields: { billingDetails: { email: "never" } },
        }}
      />
      <button type="submit" className="esi-doud-campus__doud" disabled={!stripe || submitting}>
        {submitting ? "Charging..." : `Pay $${price}`}
      </button>
      {error ? (
        <p className="esi-doud-campus__error" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}

export function DoudCampusStripePay({ email }: { email: string }) {
  const price = DOUD_CAMPUS_STUDENT_PRICE_USD.toFixed(2);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [subscriptionId, setSubscriptionId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [hostedBusy, setHostedBusy] = useState(false);
  const stripePromise = useMemo(() => (publishableKey ? loadStripe(publishableKey) : null), []);

  useEffect(() => {
    if (!publishableKey) {
      setError("Payment is not available right now.");
      setLoading(false);
      return;
    }
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/doud-campus/checkout", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ui_mode: "elements" }),
        });
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok || typeof data.client_secret !== "string") {
          setError(typeof data.error === "string" ? data.error : "Could not start the $11.11 charge.");
          return;
        }
        setClientSecret(data.client_secret);
        setSubscriptionId(typeof data.subscription_id === "string" ? data.subscription_id : null);
      } catch {
        if (!cancelled) setError("Could not start the $11.11 charge.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function payOnStripe() {
    setHostedBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/doud-campus/checkout", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ui_mode: "hosted" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || typeof data.url !== "string") {
        setError(typeof data.error === "string" ? data.error : "Could not open Stripe.");
        setHostedBusy(false);
        return;
      }
      window.location.assign(data.url);
    } catch {
      setError("Could not open Stripe.");
      setHostedBusy(false);
    }
  }

  const options: StripeElementsOptions | null = clientSecret
    ? {
        clientSecret,
        appearance: {
          theme: "stripe",
          variables: { borderRadius: "10px" },
        },
      }
    : null;

  return (
    <section className="esi-doud-campus-step" aria-labelledby="campus-pay-title">
      <p className="esi-doud-campus__kicker">Doud Campus</p>
      <h1 id="campus-pay-title" className="esi-doud-campus-step__title">
        Pay ${price}
      </h1>
      <p className="esi-doud-campus-step__lede">
        Student plan, ${price} a month. The card charge is ${price}. It renews each month until you cancel.
      </p>
      {loading ? <p className="esi-doud-campus-step__hint">Opening the card form...</p> : null}
      {error ? (
        <p className="esi-doud-campus__error" role="alert">
          {error}
        </p>
      ) : null}
      {!loading && !clientSecret ? (
        <button type="button" className="esi-doud-campus__doud" disabled={hostedBusy} onClick={() => void payOnStripe()}>
          {hostedBusy ? "Opening Stripe..." : `Pay $${price} on Stripe`}
        </button>
      ) : null}
      {options && stripePromise ? (
        <Elements stripe={stripePromise} options={options}>
          <PayForm email={email} subscriptionId={subscriptionId} />
        </Elements>
      ) : null}
    </section>
  );
}
