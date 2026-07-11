"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type UseSubscriptionActivationOptions = {
  /** True when landing from Stripe with ?checkout=success */
  checkoutSuccess: boolean;
  /** Already known active from server render */
  initiallyActive?: boolean;
  /** Max poll attempts (default 30 ≈ 60s at 2s interval) */
  maxAttempts?: number;
  intervalMs?: number;
};

/**
 * After paid checkout, webhook may lag a few seconds.
 * Calls /api/billing/fulfill once, then polls /api/billing/status until active.
 */
export function useSubscriptionActivation({
  checkoutSuccess,
  initiallyActive = false,
  maxAttempts = 30,
  intervalMs = 2000,
}: UseSubscriptionActivationOptions): {
  activating: boolean;
  active: boolean;
  timedOut: boolean;
} {
  const router = useRouter();
  const [active, setActive] = useState(initiallyActive);
  const [activating, setActivating] = useState(checkoutSuccess && !initiallyActive);
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (initiallyActive) {
      setActive(true);
      setActivating(false);
      setTimedOut(false);
      return;
    }
    if (!checkoutSuccess) {
      setActivating(false);
      return;
    }

    let cancelled = false;
    let attempts = 0;
    let intervalId: number | undefined;
    setActivating(true);
    setTimedOut(false);

    async function checkOnce(): Promise<boolean> {
      const res = await fetch("/api/billing/status", {
        credentials: "include",
        cache: "no-store",
      });
      if (!res.ok) return false;
      const data = (await res.json()) as { subscription?: { active?: boolean } | null };
      return Boolean(data.subscription?.active);
    }

    function markActive() {
      if (cancelled) return;
      setActive(true);
      setActivating(false);
      setTimedOut(false);
      router.refresh();
    }

    void (async () => {
      try {
        await fetch("/api/billing/fulfill", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        });
      } catch {
        // webhook may still win
      }

      if (cancelled) return;

      try {
        if (await checkOnce()) {
          markActive();
          return;
        }
      } catch {
        // keep polling
      }

      intervalId = window.setInterval(() => {
        void (async () => {
          attempts += 1;
          try {
            if (await checkOnce()) {
              if (intervalId != null) window.clearInterval(intervalId);
              markActive();
              return;
            }
          } catch {
            // keep polling
          }
          if (attempts >= maxAttempts) {
            if (intervalId != null) window.clearInterval(intervalId);
            if (!cancelled) {
              setActivating(false);
              setTimedOut(true);
            }
          }
        })();
      }, intervalMs);
    })();

    return () => {
      cancelled = true;
      if (intervalId != null) window.clearInterval(intervalId);
    };
  }, [checkoutSuccess, initiallyActive, maxAttempts, intervalMs, router]);

  return { activating, active, timedOut };
}
