"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { formatUsdCents } from "@/lib/db/head-lead-payouts";
import { HEAD_LEAD_AGREEMENT } from "@/lib/legal/beta-program-agreements";

type Props = {
  token: string;
  /** On the full contract page — skip “review the agreement” intro. */
  embedded?: boolean;
};

export function HeadLeadSignClient({ token, embedded = false }: Props) {
  const [name, setName] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [payCents, setPayCents] = useState<number | null>(null);
  const [already, setAlready] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const agreementHref = `${HEAD_LEAD_AGREEMENT.href}?token=${encodeURIComponent(token)}#acceptance`;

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
    if (!accepted) {
      setError("Check “I accept the terms” before submitting.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/beta/head-lead-sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, accepted: true }),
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
          Thanks{name ? `, ${name}` : ""}. We recorded your acceptance. After we confirm, we
          provision your Head Lead portal and personal checkout code. Watch your email.
        </p>
        {payCents != null && payCents > 0 ? (
          <p>
            Agreed pay: <strong>{formatUsdCents(payCents)}</strong> / month per tester you recruit
            and manage
            {` (e.g. 10 → ${formatUsdCents(payCents * 10)}/mo)`}.
          </p>
        ) : null}
        {!embedded ? (
          <p>
            <Link href={agreementHref}>Read the full contract →</Link>
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="esi-head-lead-apply esi-legal-accept">
      {!embedded ? (
        <>
          <p>
            {name ? `Hi ${name}. ` : null}
            Review the <Link href={agreementHref}>Head Beta Lead payment agreement / contract</Link>
            , then accept and submit below. We provision your portal and invite codes only after you
            sign.
          </p>
          <ul className="esi-head-lead__rules">
            <li>Independent contractor, not an employee.</li>
            {payCents != null && payCents > 0 ? (
              <li>
                Pay: <strong>{formatUsdCents(payCents)}</strong> / month per tester you recruit and
                manage. Example: 10 testers → <strong>{formatUsdCents(payCents * 10)}</strong> /
                month.
              </li>
            ) : (
              <li>Pay: the monthly rate per managed tester stated in this agreement.</li>
            )}
            <li>Confidential product, roster, and invite codes.</li>
          </ul>
        </>
      ) : (
        <>
          {name ? (
            <p className="esi-head-lead-apply__hint">
              Hi {name} — accept and submit below to record your signature.
            </p>
          ) : null}
          {payCents != null && payCents > 0 ? (
            <p className="esi-head-lead-apply__hint">
              Agreed pay: <strong>{formatUsdCents(payCents)}</strong> / month per managed tester.
            </p>
          ) : null}
        </>
      )}
      {status ? <p className="esi-head-lead-apply__hint">Status: {status}</p> : null}
      <label className="esi-careers-field esi-head-lead-apply__check">
        <input
          type="checkbox"
          checked={accepted}
          onChange={(e) => setAccepted(e.target.checked)}
          required
        />
        <span>
          I accept the {HEAD_LEAD_AGREEMENT.shortTitle},{" "}
          <Link href="/legal/terms">Terms</Link>, and{" "}
          <Link href="/legal/privacy">Privacy Policy</Link>.{" "}
          <span className="esi-careers-field__req">*</span>
        </span>
      </label>
      {error ? (
        <p className="esi-head-lead-apply__error" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="button"
        className="esi-careers-hero-grid__cta"
        disabled={busy || already || !accepted}
        onClick={() => void sign()}
      >
        {busy ? "Submitting…" : "I accept — submit signature"}
      </button>
    </div>
  );
}
