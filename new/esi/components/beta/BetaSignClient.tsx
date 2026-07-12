"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type Props = { token: string };

export function BetaSignClient({ token }: Props) {
  const [name, setName] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [already, setAlready] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch(`/api/beta/beta-sign?token=${encodeURIComponent(token)}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? data.message ?? "Invalid sign link");
        return;
      }
      setName(data.name ?? null);
      setStatus(data.status ?? null);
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
      const res = await fetch("/api/beta/beta-sign", {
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
          Thanks{name ? `, ${name}` : ""}. We will review your signature and email your beta invite
          code for checkout. Watch your inbox.
        </p>
        <p>
          <Link href="/legal/beta-agreement">Read the full agreement →</Link>
        </p>
      </div>
    );
  }

  return (
    <div className="esi-head-lead-apply">
      <p>
        {name ? `Hi ${name}. ` : null}
        Review the <Link href="/legal/beta-agreement">Beta Program Agreement</Link>, then confirm
        below. Your invite code is emailed only after you sign and we approve.
      </p>
      <ul className="esi-head-lead__rules">
        <li>Non-public product details are confidential and may be trade secrets.</li>
        <li>Do not publish deep demos, invite codes, or internal metrics without approval.</li>
        <li>Feedback you send is assigned to Aba, Inc (Esi).</li>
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
        {busy ? "Signing…" : "I agree — sign Beta Program Agreement"}
      </button>
    </div>
  );
}