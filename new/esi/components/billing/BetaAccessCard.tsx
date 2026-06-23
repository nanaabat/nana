"use client";

import { useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { BETA_PRICE_USD } from "@/types/billing";
import type { SubscriptionSummary } from "@/types/billing";

type BetaAccessCardProps = {
  subscription: SubscriptionSummary | null;
  checkoutSuccess?: boolean;
};

export function BetaAccessCard({ subscription, checkoutSuccess }: BetaAccessCardProps) {
  const [inviteCode, setInviteCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isActive = subscription?.active ?? false;

  async function startCheckout() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invite_code: inviteCode.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not start checkout");
        return;
      }
      if (data.url) {
        window.location.href = data.url;
      }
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
        <h2 className="text-lg font-semibold text-[var(--esi-text)]">Esi Beta Access</h2>
        <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
          Early access to design history in Rhino. ${BETA_PRICE_USD}/month · invite-only · cancel
          anytime.
        </p>
      </div>

      {checkoutSuccess && (
        <p className="rounded-md bg-green-500/10 px-3 py-2 text-sm text-green-700 dark:text-green-400">
          Payment received — connect OOO for Rhino from Studio when ready.
        </p>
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
          <Button variant="secondary" onClick={openPortal} disabled={loading}>
            Manage billing
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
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
          <Button variant="primary" onClick={startCheckout} disabled={loading || !inviteCode.trim()}>
            Subscribe — ${BETA_PRICE_USD}/mo
          </Button>
          <p className="text-xs text-[var(--esi-text-muted)]">
            No free tier. By subscribing you agree to our Beta terms and Privacy Policy.
          </p>
        </div>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
    </Card>
  );
}
