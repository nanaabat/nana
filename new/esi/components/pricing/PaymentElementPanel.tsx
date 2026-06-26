"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  loadStripe,
  type Stripe,
  type StripeElementsOptions,
  type Appearance,
} from "@stripe/stripe-js";
import {
  Elements,
  PaymentElement,
  AddressElement,
  ExpressCheckoutElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import type { BillingCycle } from "@/lib/pricing/tiers";

export type CheckoutBreakdown = {
  subtotalUsd: number;
  bufferUsd?: number;
  processingFeeUsd: number;
  taxUsd: number;
  taxRatePercent: number;
  taxLabel: string;
  taxActive: boolean;
  totalUsd: number;
  periodLabel: string;
};

type Addr = {
  country?: string;
  state?: string;
  postalCode?: string;
  line1?: string;
  line2?: string;
  city?: string;
};

const stripeCache = new Map<string, Promise<Stripe | null>>();

function getStripePromise(publishableKey: string): Promise<Stripe | null> {
  let promise = stripeCache.get(publishableKey);
  if (!promise) {
    promise = loadStripe(publishableKey).catch((err) => {
      console.error("[checkout] loadStripe failed", err);
      return null;
    });
    stripeCache.set(publishableKey, promise);
  }
  return promise;
}

const appearance: Appearance = {
  theme: "stripe",
  variables: {
    colorPrimary: "#000000",
    colorBackground: "#ffffff",
    colorText: "#1a1a1a",
    colorTextSecondary: "rgba(0,0,0,0.55)",
    colorDanger: "#b42318",
    fontFamily: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    fontSizeBase: "14px",
    fontWeightNormal: "450",
    borderRadius: "10px",
    spacingUnit: "4px",
    gridRowSpacing: "14px",
    accessibleColorOnColorPrimary: "#ffffff",
  },
  rules: {
    ".Input": {
      border: "1px solid rgba(0, 0, 0, 0.13)",
      boxShadow: "none",
      padding: "11px 12px",
    },
    ".Input:focus": {
      border: "1px solid rgba(0, 0, 0, 0.55)",
      boxShadow: "0 0 0 3px rgba(0,0,0,0.06)",
    },
    ".Input::placeholder": { color: "rgba(0,0,0,0.35)" },
    ".Label": { fontWeight: "500", color: "rgba(0, 0, 0, 0.55)", fontSize: "12.5px" },
    ".Tab, .Block": { border: "1px solid rgba(0, 0, 0, 0.12)", boxShadow: "none" },
    ".Tab:hover": { border: "1px solid rgba(0, 0, 0, 0.3)" },
    ".Tab--selected, .Tab--selected:hover": {
      border: "1px solid rgba(0, 0, 0, 0.9)",
      boxShadow: "0 0 0 1px rgba(0,0,0,0.9)",
    },
    ".AccordionItem": { border: "1px solid rgba(0, 0, 0, 0.12)", boxShadow: "none" },
  },
};

function LockIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden focusable="false">
      <rect x="4" y="10" width="16" height="11" rx="2" fill="currentColor" opacity="0.85" />
      <path
        d="M8 10V7a4 4 0 0 1 8 0v3"
        stroke="currentColor"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}

function InnerForm({
  inviteCode,
  billingCycle,
  email,
  amountUsd,
  onAddressChange,
  getAddress,
  onError,
}: {
  inviteCode: string;
  billingCycle: BillingCycle;
  email?: string | null;
  amountUsd: number;
  onAddressChange: (address: Addr, complete: boolean) => void;
  getAddress: () => Addr;
  onError?: (message: string) => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [paymentReady, setPaymentReady] = useState(false);
  // Start visible so Stripe can initialize and detect Link/wallets; only hide
  // after onReady reports there are no express methods available.
  const [expressReady, setExpressReady] = useState(false);
  const [expressAvailable, setExpressAvailable] = useState(true);
  const [localError, setLocalError] = useState<string | null>(null);

  const fail = (message: string) => {
    setLocalError(message);
    onError?.(message);
  };

  async function createIntent(address: Addr): Promise<string | null> {
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invite_code: inviteCode,
          billing_cycle: billingCycle,
          ui_mode: "elements",
          address: {
            country: address.country,
            state: address.state,
            postal_code: address.postalCode,
            line1: address.line1,
            line2: address.line2,
            city: address.city,
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.client_secret) {
        fail(data.message ?? data.error ?? `Could not start checkout (HTTP ${res.status})`);
        return null;
      }
      return data.client_secret as string;
    } catch {
      fail("Network error starting checkout");
      return null;
    }
  }

  async function finalize(clientSecret: string): Promise<boolean> {
    if (!stripe || !elements) return false;
    const { error, paymentIntent } = await stripe.confirmPayment({
      elements,
      clientSecret,
      confirmParams: { return_url: `${window.location.origin}/billing?checkout=success` },
      redirect: "if_required",
    });
    if (error) {
      fail(error.message ?? "Payment could not be completed");
      return false;
    }
    if (
      paymentIntent &&
      (paymentIntent.status === "succeeded" || paymentIntent.status === "processing")
    ) {
      router.push("/billing?checkout=success");
      return true;
    }
    return false;
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!stripe || !elements) return;

    setSubmitting(true);
    setLocalError(null);

    const submitResult = await elements.submit();
    if (submitResult.error) {
      setLocalError(submitResult.error.message ?? "Please check your details");
      setSubmitting(false);
      return;
    }

    const clientSecret = await createIntent(getAddress());
    if (!clientSecret) {
      setSubmitting(false);
      return;
    }

    const done = await finalize(clientSecret);
    if (!done) setSubmitting(false);
  }

  // Express checkout (the green "Pay with Link" / wallet button) shares the
  // same deferred subscription confirm flow as the manual form below.
  const handleExpressConfirm = async (event: {
    billingDetails?: {
      address?: {
        country?: string | null;
        state?: string | null;
        postal_code?: string | null;
        line1?: string | null;
        line2?: string | null;
        city?: string | null;
      } | null;
    } | null;
  }) => {
    if (!stripe || !elements) return;
    setLocalError(null);

    const submitResult = await elements.submit();
    if (submitResult.error) {
      setLocalError(submitResult.error.message ?? "Please check your details");
      return;
    }

    const bdAddr = event.billingDetails?.address;
    const address: Addr = bdAddr
      ? {
          country: bdAddr.country ?? undefined,
          state: bdAddr.state ?? undefined,
          postalCode: bdAddr.postal_code ?? undefined,
          line1: bdAddr.line1 ?? undefined,
          line2: bdAddr.line2 ?? undefined,
          city: bdAddr.city ?? undefined,
        }
      : getAddress();

    const clientSecret = await createIntent(address);
    if (!clientSecret) return;
    await finalize(clientSecret);
  };

  return (
    <form onSubmit={handleSubmit} className="esi-payment-element">
      <div
        className="esi-express"
        style={expressReady && !expressAvailable ? { display: "none" } : undefined}
      >
        <ExpressCheckoutElement
          onReady={(e) => {
            setExpressReady(true);
            setExpressAvailable(Boolean(e.availablePaymentMethods));
          }}
          onClick={(e) => e.resolve({ emailRequired: true, billingAddressRequired: true })}
          onConfirm={handleExpressConfirm}
          options={{
            buttonHeight: 46,
            paymentMethods: { applePay: "auto", googlePay: "auto", link: "auto" },
          }}
        />
      </div>
      {expressReady && expressAvailable ? (
        <div className="esi-checkout-split__or" aria-hidden>
          <span>OR</span>
        </div>
      ) : null}

      <p className="esi-checkout-split__section-label">Contact information</p>
      <div className="esi-checkout-split__email">
        <span className="esi-checkout-split__email-label">Email</span>
        <span className="esi-checkout-split__email-value">{email ?? ""}</span>
      </div>

      <p className="esi-checkout-split__section-label">Billing address</p>
      <AddressElement
        options={{ mode: "billing" }}
        onChange={(e) => {
          const a = e.value.address;
          onAddressChange(
            {
              country: a.country,
              state: a.state,
              postalCode: a.postal_code,
              line1: a.line1,
              line2: a.line2 ?? undefined,
              city: a.city,
            },
            e.complete
          );
        }}
      />

      <p className="esi-checkout-split__section-label">Payment method</p>
      {!paymentReady ? (
        <p className="esi-checkout-split__hint">Loading payment methods…</p>
      ) : null}
      <PaymentElement
        onReady={() => setPaymentReady(true)}
        options={{
          layout: {
            type: "accordion",
            defaultCollapsed: false,
            radios: "always",
            spacedAccordionItems: true,
          },
        }}
      />

      {localError ? <p className="esi-checkout-split__error">{localError}</p> : null}
      <button
        type="submit"
        className="esi-checkout-split__submit"
        disabled={!stripe || !paymentReady || submitting}
      >
        {submitting ? "Processing…" : `Subscribe · $${amountUsd.toFixed(2)}`}
      </button>
      <p className="esi-checkout-split__secure">
        <LockIcon />
        Secure, encrypted payment
      </p>
      <p className="esi-checkout-split__legal">
        By subscribing, you authorize Esi to charge you according to the terms until you cancel.
      </p>
    </form>
  );
}

export function PaymentElementPanel({
  publishableKey,
  inviteCode,
  billingCycle,
  email,
  onBreakdown,
  onError,
}: {
  publishableKey: string;
  inviteCode: string;
  billingCycle: BillingCycle;
  email?: string | null;
  onBreakdown?: (breakdown: CheckoutBreakdown) => void;
  onError?: (message: string) => void;
}) {
  const [amount, setAmount] = useState<number | null>(null);
  const addressRef = useRef<Addr>({ country: "US" });

  const fetchPreview = useCallback(
    async (addr: Addr) => {
      try {
        const res = await fetch("/api/billing/tax-preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            billing_cycle: billingCycle,
            country: addr.country,
            state: addr.state,
            postal_code: addr.postalCode,
            line1: addr.line1,
            city: addr.city,
          }),
        });
        const data = await res.json();
        if (res.ok) {
          setAmount(Math.max(50, Math.round(data.totalUsd * 100)));
          onBreakdown?.(data as CheckoutBreakdown);
        }
      } catch {
        // keep last amount
      }
    },
    [billingCycle, onBreakdown]
  );

  useEffect(() => {
    void fetchPreview(addressRef.current);
  }, [fetchPreview]);

  const handleAddressChange = useCallback(
    (address: Addr, complete: boolean) => {
      addressRef.current = {
        country: address.country,
        state: address.state,
        postalCode: address.postalCode,
        line1: address.line1,
        line2: address.line2,
        city: address.city,
      };
      if (complete) void fetchPreview(addressRef.current);
    },
    [fetchPreview]
  );

  const getAddress = useCallback(() => addressRef.current, []);

  if (!publishableKey) {
    return (
      <p className="esi-checkout-split__error">
        Stripe publishable key is missing — set NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY and restart the dev server.
      </p>
    );
  }

  if (amount == null) {
    return <p className="esi-checkout-split__hint">Preparing secure payment…</p>;
  }

  const options: StripeElementsOptions = {
    mode: "subscription",
    amount,
    currency: "usd",
    appearance,
  };

  return (
    <Elements stripe={getStripePromise(publishableKey)} options={options}>
      <InnerForm
        inviteCode={inviteCode}
        billingCycle={billingCycle}
        email={email}
        amountUsd={amount / 100}
        onAddressChange={handleAddressChange}
        getAddress={getAddress}
        onError={onError}
      />
    </Elements>
  );
}
