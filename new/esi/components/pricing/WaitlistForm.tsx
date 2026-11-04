"use client";

import { useState } from "react";
import { pricingTiers, type PricingTierId } from "@/lib/pricing/tiers";
import { readApiJson } from "@/lib/api/read-api-json";
import { normalizeWaitlistTierId, waitlistContentForTier } from "@/lib/pricing/waitlist-content";
import {
  formatWaitlistDisplayPosition,
  waitlistDisplayNumberFromPayload,
} from "@/lib/waitlist/display-position";

type WaitlistFormProps = {
  tierId?: PricingTierId | null;
  userEmail?: string | null;
  onSuccess?: () => void;
  compact?: boolean;
  variant?: "default" | "checkout";
  ctaLabel?: string;
  legalNote?: string;
};

export function WaitlistForm({
  tierId,
  userEmail,
  onSuccess,
  compact = false,
  variant = "default",
  ctaLabel = "Join waitlist",
  legalNote,
}: WaitlistFormProps) {
  const normalizedTier = normalizeWaitlistTierId(tierId);
  const tier = normalizedTier ? pricingTiers[normalizedTier] : null;
  const tierName = (normalizedTier && waitlistContentForTier(normalizedTier)?.kicker) || tier?.label;
  const [email, setEmail] = useState(userEmail ?? "");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isCheckout = variant === "checkout";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!normalizedTier) {
      setError("Choose a plan on the pricing page, then join from there.");
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier: normalizedTier, email: email.trim() || undefined }),
      });
      const parsed = await readApiJson(res);
      if (!parsed.ok) {
        setError(parsed.error);
        return;
      }
      const displayNumber = waitlistDisplayNumberFromPayload(parsed.data);
      if (displayNumber == null) {
        setError("Could not join waitlist");
        return;
      }
      setDone(displayNumber);
      onSuccess?.();
    } catch {
      setError("Network error try again");
    } finally {
      setLoading(false);
    }
  }

  if (done != null) {
    return (
      <p
        className={
          isCheckout
            ? "esi-waitlist-page__success"
            : `esi-waitlist__success${compact ? " esi-waitlist__success--compact" : ""}`
        }
      >
        You&apos;re #{formatWaitlistDisplayPosition(done)}
        {tierName ? ` for ${tierName}` : ""}. We&apos;ll ping you when it ships.
      </p>
    );
  }

  if (isCheckout) {
    return (
      <form onSubmit={submit}>
        <label className="esi-checkout-split__field esi-checkout-split__field--plain">
          <span className="sr-only">Email</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@studio.com"
            className="esi-checkout-split__input"
            autoComplete="email"
            autoFocus
            required={!userEmail}
          />
        </label>
        {userEmail ? (
          <p className="esi-checkout-split__hint">
            Signed in as {userEmail}. Leave blank to use your account email.
          </p>
        ) : null}
        <button
          type="submit"
          className="esi-checkout-split__submit"
          disabled={loading || !normalizedTier}
        >
          {loading ? "Saving…" : ctaLabel}
        </button>
        {legalNote ? <p className="esi-checkout-split__legal">{legalNote}</p> : null}
        {error ? <p className="esi-checkout-split__error">{error}</p> : null}
      </form>
    );
  }

  return (
    <form onSubmit={submit} className={`esi-waitlist__form${compact ? " esi-waitlist__form--compact" : ""}`}>
      {tier ? (
        <p className="esi-waitlist__form-tier">
          Joining waitlist for <strong>{tierName}</strong>
        </p>
      ) : null}
      <label className="esi-waitlist__label">
        Email
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@studio.com"
          className="esi-waitlist__input"
          autoComplete="email"
          required={!userEmail}
        />
      </label>
      <p className="esi-waitlist__hint">
        {userEmail
          ? "We can use your account email if you leave this blank."
          : "We only email about this tier and related early access."}
      </p>
      <button type="submit" className="esi-waitlist__submit" disabled={loading || !normalizedTier}>
        {loading ? "Joining…" : ctaLabel}
      </button>
      {error ? <p className="esi-waitlist__error">{error}</p> : null}
    </form>
  );
}
