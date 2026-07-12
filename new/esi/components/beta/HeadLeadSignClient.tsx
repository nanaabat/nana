"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { formatUsdCents } from "@/lib/db/head-lead-payouts";

type Props = { token: string };

export function HeadLeadSignClient({ token }: Props) {
  const [name, setName] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [payCents, setPayCents] = useState<number | null>(null);
  const [already, setAlready] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch(`/api/beta/head-lead-sign?token=${encodeURIComponent(token)}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? data.message ?? "Invalid sign link");
        return;
      }
      setName(data.name ?? null);
      setStatus(data.status ?? null);
      setPayCents(
        typeof data.pay_cents_per_recruit === "number" ? data.pay_cents_per_recruit : null,
      );
      setAlready(Boolean(data.already_signed));
      if (data.already_signed) setDone(true);
    } catch {
      setError("Network error loading agreement");
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  async function sign() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/beta/head-lead-sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? data.message ?? "Could not sign");
        return;
      }
      setDone(true);
      setAlready(Boolean(data.already_signed));
      setStatus(data.status ?? "signed");
    } catch {
      setError("Network error signing");
    } finally {
      setBusy(false);
    }
  }

  if (error && !name) {
    return (
      <p className="esi-beta-program__alert" role="alert">
        {error}
      </p>
    );
  }

  if (done) {
    return (
      <div className="esi-head-lead-apply__success" role="status">
        <h2 className="esi-head-lead-apply__success-title">Agreement signed</h2>
        <p>
          Thanks{name ? `, ${name}` : ""}. We will provision your Head Lead portal and personal
          checkout code after we confirm. Watch your email.
        </p>
        {payCents != null && payCents > 0 ? (
          <p>
            Agreed pay: <strong>{formatUsdCents(payCents)}</strong> / month per tester you recruit
            and manage
            {` (e.g. 10 → ${formatUsdCents(payCents * 10)}/mo)`}.
          </p>
        ) : null}
        <p>
          <Link href="/legal/head-lead-agreement">Read the full contract →</Link>
        </p>
      </div>
    );
  }

  return (
    <div className="esi-head-lead-apply">
      <p>
        {name ? `Hi ${name}. ` : null}
        Review the{" "}
        <Link href="/legal/head-lead-agreement">Head Beta Lead payment agreement / contract</Link>
        , then confirm below. We provision your portal and invite codes only after you sign.
      </p>
      <ul className="esi-head-lead__rules">
        <li>Independent contractor — not an employee.</li>
        {payCents != null && payCents > 0 ? (
          <li>
            Pay: <strong>{formatUsdCents(payCents)}</strong> / month per tester you recruit and
            manage. Example: 10 testers → <strong>{formatUsdCents(payCents * 10)}</strong> / month.
          </li>
        ) : (
          <li>Pay: the monthly rate per managed tester stated in this agreement.</li>
        )}
        <li>Confidential product, roster, and invite codes.</li>
      </ul>
      {status ? <p className="esi-head-lead-apply__hint">Status: {status}</p> : null}
      {error ? (
        <p className="esi-head-lead-apply__error" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="button"
        className="esi-careers-hero-grid__cta"
        disabled={busy || already}
        onClick={() => void sign()}
      >
        {busy ? "Signing…" : "I agree — sign payment agreement"}
      </button>
    </div>
  );
}
