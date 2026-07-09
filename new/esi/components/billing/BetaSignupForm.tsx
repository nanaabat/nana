"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { BETA_PRICE_FOOTNOTE, BETA_PRICE_USD } from "@/types/billing";

type BetaSignupFormProps = {
  initialCode?: string;
  isLoggedIn: boolean;
};

export function BetaSignupForm({ initialCode = "", isLoggedIn }: BetaSignupFormProps) {
  const router = useRouter();
  const [code, setCode] = useState(initialCode);
  const [valid, setValid] = useState<boolean | null>(null);
  const [complimentary, setComplimentary] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!code.trim()) {
      setValid(null);
      setComplimentary(false);
      return;
    }
    const t = setTimeout(async () => {
      setChecking(true);
      try {
        const res = await fetch(`/api/invite/validate?code=${encodeURIComponent(code.trim())}`);
        const data = await res.json();
        setValid(Boolean(data.valid));
        setComplimentary(Boolean(data.complimentary));
        setReason(data.reason ?? null);
      } catch {
        setValid(null);
        setComplimentary(false);
      } finally {
        setChecking(false);
      }
    }, 400);
    return () => clearTimeout(t);
  }, [code]);

  async function continueAccess() {
    if (!isLoggedIn) {
      router.push(`/login?next=${encodeURIComponent(`/billing?invite=${encodeURIComponent(code.trim())}`)}`);
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const endpoint = complimentary ? "/api/billing/activate-invite" : "/api/billing/checkout";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invite_code: code.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message ?? data.error ?? "Could not continue");
        return;
      }
      if (complimentary) {
        router.push("/billing?checkout=success");
        return;
      }
      if (data.url) window.location.href = data.url;
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="esi-beta-signup flex max-w-md flex-col gap-4">
      <label className="text-sm text-[var(--esi-text-muted)]">
        Invite code
        <input
          type="text"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          className="mt-1 w-full rounded-md border border-[var(--esi-border)] bg-[var(--esi-surface)] px-3 py-2 text-[var(--esi-text)]"
          placeholder="BETA-XXXX"
        />
      </label>

      {checking && <p className="text-xs text-[var(--esi-text-muted)]">Checking code…</p>}
      {!checking && valid === true && !complimentary && (
        <p className="text-xs text-[var(--esi-text-muted)]">Invite code is valid — proceed to subscribe.</p>
      )}
      {!checking && valid === true && complimentary && (
        <p className="text-xs text-[var(--esi-text-muted)]">Test access code — no payment required.</p>
      )}
      {!checking && valid === false && (
        <p className="text-xs text-red-600">
          Invalid or used invite code{reason ? ` (${reason})` : ""}.
        </p>
      )}

      {!isLoggedIn ? (
        <Button
          variant="primary"
          disabled={!valid}
          onClick={() =>
            router.push(
              `/login?next=${encodeURIComponent(`/billing?invite=${encodeURIComponent(code.trim())}`)}`
            )
          }
        >
          Sign in to continue
        </Button>
      ) : (
        <Button variant="primary" disabled={!valid || loading} onClick={continueAccess}>
          {complimentary
            ? "Activate beta access"
            : `Continue to payment — $${BETA_PRICE_USD}/mo`}
        </Button>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <p className="text-xs text-[var(--esi-text-muted)]">{BETA_PRICE_FOOTNOTE}</p>

      <p className="text-xs text-[var(--esi-text-muted)]">
        Already subscribed? <Link href="/billing">Billing</Link>
      </p>
    </div>
  );
}
