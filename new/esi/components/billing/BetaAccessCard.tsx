"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { BETA_PRICE_FOOTNOTE, BETA_PRICE_USD } from "@/types/billing";
import { startProCheckout } from "@/lib/billing/start-pro-checkout";
import type { SubscriptionSummary } from "@/types/billing";

type BetaAccessCardProps = {
  subscription: SubscriptionSummary | null;
  checkoutSuccess?: boolean;
  initialInviteCode?: string;
};

export function BetaAccessCard({
  subscription,
  checkoutSuccess,
  initialInviteCode = "",
}: BetaAccessCardProps) {
  const [inviteCode, setInviteCode] = useState(initialInviteCode);
  const [complimentary, setComplimentary] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isActive = subscription?.active ?? false;
  const hasInvite = Boolean(inviteCode.trim());

  useEffect(() => {
    if (!initialInviteCode.trim()) return;
    setInviteCode(initialInviteCode.trim().toUpperCase());
  }, [initialInviteCode]);

  useEffect(() => {
    if (!hasInvite || isActive) {
      setComplimentary(false);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/invite/validate?code=${encodeURIComponent(inviteCode.trim())}`);
        const data = await res.json();
        setComplimentary(Boolean(data.valid && data.complimentary));
      } catch {
        setComplimentary(false);
      }
    }, 400);
    return () => clearTimeout(t);
  }, [inviteCode, hasInvite, isActive]);

  async function startCheckout() {
    setError(null);
    setLoading(true);
    try {
      const result = await startProCheckout({
        inviteCode: inviteCode.trim(),
      });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      if (result.type === "complimentary") {
        window.location.href = "/billing?checkout=success";
        return;
      }
      window.location.href = result.url;
    } catch {
      setError("Network error — try again");
    } finally {
      setLoading(false);
    }
  }

  async function openPortal() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/billing/portal", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not open billing portal");
        return;
      }
      if (data.url) window.location.href = data.url;
    } catch {
      setError("Network error — try again");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="esi-beta-access flex max-w-lg flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold text-[var(--esi-text)]">Pro (Beta)</h2>
        <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
          Pro (Beta) — ${BETA_PRICE_USD}/month · invite code required · cancel anytime.
        </p>
        <p className="mt-2 text-xs text-[var(--esi-text-muted)]">{BETA_PRICE_FOOTNOTE}</p>
      </div>

      {checkoutSuccess && (
        <div className="flex flex-col gap-3 rounded-md bg-green-500/10 px-3 py-3">
          <p className="text-sm text-green-700 dark:text-green-400">
            Payment received — Pro is active. Studio and OOO for Rhino are unlocked.
          </p>
          <Link href="/studio">
            <Button variant="primary" className="w-full">
              Open Studio
            </Button>
          </Link>
        </div>
      )}

      {isActive ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-[var(--esi-text)]">
            Status: <strong>{subscription?.status}</strong>
            {subscription?.current_period_end && (
              <span className="text-[var(--esi-text-muted)]">
                {" "}
                · renews{" "}
                {new Date(subscription.current_period_end).toLocaleDateString()}
              </span>
            )}
          </p>
          <Link href="/studio">
            <Button variant="primary" className="w-full">
              Open Studio
            </Button>
          </Link>
          <Button variant="secondary" onClick={openPortal} disabled={loading}>
            Manage billing
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-[var(--esi-text)]">
            Studio and Rhino connect require Pro. Free includes your public portfolio and messaging.
          </p>
          <label className="text-sm text-[var(--esi-text-muted)]">
            Invite code
            <input
              type="text"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              placeholder="BETA-XXXX"
              className="mt-1 w-full rounded-md border border-[var(--esi-border)] bg-[var(--esi-surface)] px-3 py-2 text-sm text-[var(--esi-text)]"
              autoComplete="off"
            />
          </label>
          <Button
            variant="primary"
            onClick={startCheckout}
            disabled={loading || !inviteCode.trim()}
          >
            {complimentary
              ? "Activate Pro access (no charge)"
              : `Subscribe to Pro — $${BETA_PRICE_USD}/mo`}
          </Button>
          <p className="text-xs text-[var(--esi-text-muted)]">
            <a href="/pricing" className="underline">Compare plans</a> · By subscribing you agree to Beta terms.
          </p>
        </div>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
    </Card>
  );
}
