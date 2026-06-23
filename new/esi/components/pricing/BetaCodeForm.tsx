"use client";

import Link from "next/link";
import { useState } from "react";
import { waitlistBetaBlock } from "@/lib/pricing/waitlist-content";

type BetaCodeFormProps = {
  userEmail?: string | null;
};

export function BetaCodeForm({ userEmail }: BetaCodeFormProps) {
  const [email, setEmail] = useState(userEmail ?? "");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/beta/request-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message ?? "Could not request beta code");
        return;
      }
      setDone(true);
    } catch {
      setError("Network error — try again");
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="esi-waitlist-page__beta-block" id="try-beta">
        <p className="esi-checkout-split__section-label">{waitlistBetaBlock.kicker}</p>
        <p className="esi-waitlist-page__beta-success">{waitlistBetaBlock.successMessage}</p>
        <p className="esi-waitlist-page__beta-have-code">
          {waitlistBetaBlock.haveCodeLabel}{" "}
          <Link href={waitlistBetaBlock.checkoutHref}>{waitlistBetaBlock.tryLabel} →</Link>
        </p>
      </div>
    );
  }

  return (
    <div className="esi-waitlist-page__beta-block" id="try-beta">
      <p className="esi-checkout-split__section-label">{waitlistBetaBlock.kicker}</p>
      <p className="esi-waitlist-page__beta-lede">{waitlistBetaBlock.line}</p>
      <form onSubmit={submit}>
        <label className="esi-checkout-split__field esi-checkout-split__field--plain">
          <span className="sr-only">Email for beta code</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@studio.com"
            className="esi-checkout-split__input"
            autoComplete="email"
            required={!userEmail}
          />
        </label>
        {!userEmail ? (
          <p className="esi-checkout-split__hint">{waitlistBetaBlock.hint}</p>
        ) : (
          <p className="esi-checkout-split__hint">
            Signed in as {userEmail}. Leave blank to use your account email.
          </p>
        )}
        <button type="submit" className="esi-checkout-split__submit esi-checkout-split__submit--outline" disabled={loading}>
          {loading ? "Sending…" : waitlistBetaBlock.ctaLabel}
        </button>
        <p className="esi-waitlist-page__beta-have-code">
          {waitlistBetaBlock.haveCodeLabel}{" "}
          <Link href={waitlistBetaBlock.checkoutHref}>{waitlistBetaBlock.tryLabel} →</Link>
        </p>
        {error ? <p className="esi-checkout-split__error">{error}</p> : null}
      </form>
    </div>
  );
}
