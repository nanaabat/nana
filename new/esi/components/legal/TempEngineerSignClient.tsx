"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { TEMP_ENGINEER_AGREEMENT } from "@/lib/legal/beta-program-agreements";

type Props = {
  token: string;
  embedded?: boolean;
};

type Snapshot = {
  name: string | null;
  email: string | null;
  status: string | null;
  already_signed: boolean;
  access_end_at: string | null;
  systems_in_scope: string | null;
  compensation_summary: string | null;
};

function formatWhen(iso: string | null): string | null {
  if (!iso) return null;
  try {
    return new Date(iso).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

export function TempEngineerSignClient({ token, embedded = false }: Props) {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [needLogin, setNeedLogin] = useState(false);

  const agreementHref = `${TEMP_ENGINEER_AGREEMENT.href}?token=${encodeURIComponent(token)}#acceptance`;
  const loginHref = `/login?next=${encodeURIComponent(agreementHref)}`;

  const load = useCallback(async () => {
    setError(null);
    setNeedLogin(false);
    try {
      const res = await fetch(`/api/temp-engineer/sign?token=${encodeURIComponent(token)}`, {
        credentials: "include",
      });
      const data = await res.json();
      if (res.status === 401) {
        setNeedLogin(true);
        setError("Sign in with the invited email to continue.");
        return;
      }
      if (!res.ok) {
        setError(data.error ?? data.message ?? "Invalid sign link");
        return;
      }
      setSnap({
        name: data.name ?? null,
        email: data.email ?? null,
        status: data.status ?? null,
        already_signed: Boolean(data.already_signed),
        access_end_at: data.access_end_at ?? null,
        systems_in_scope: data.systems_in_scope ?? null,
        compensation_summary: data.compensation_summary ?? null,
      });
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
      setError('Check "I accept the terms" before submitting.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/temp-engineer/sign", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, accepted: true }),
      });
      const data = await res.json();
      if (res.status === 401) {
        setNeedLogin(true);
        setError("Sign in with the invited email to continue.");
        return;
      }
      if (!res.ok) {
        setError(data.error ?? data.message ?? "Could not sign");
        return;
      }
      setDone(true);
      if (embedded) {
        window.setTimeout(() => {
          window.location.assign("/engineer");
        }, 600);
      }
    } catch {
      setError("Network error signing");
    } finally {
      setBusy(false);
    }
  }

  if (needLogin) {
    return (
      <div className="esi-head-lead-apply">
        <p className="esi-beta-program__alert" role="alert">
          {error || "Sign in required."}
        </p>
        <p>
          <Link href={loginHref} className="esi-careers-hero-grid__cta">
            Sign in to continue →
          </Link>
        </p>
      </div>
    );
  }

  if (error && !snap) {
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
          Thanks{snap?.name ? `, ${snap.name}` : ""}. We recorded your acceptance. Open the
          engineer portal for GitHub and document access status. You do not get Admin OS access.
        </p>
        <p>
          <Link href="/engineer">Open engineer portal →</Link>
        </p>
        {!embedded ? (
          <p>
            <Link href={agreementHref}>Read the full agreement →</Link>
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
            {snap?.name ? `Hi ${snap.name}. ` : null}
            Sign in with the invited email, review the{" "}
            <Link href={agreementHref}>temporary engineer agreement</Link>, then accept below.
          </p>
          <ul className="esi-head-lead__rules">
            <li>Temporary access only. Company may terminate at any time.</li>
            <li>No Admin OS access.</li>
            <li>
              Confidentiality + IP: Aba, Inc (Esi) owns what you see and everything you write or
              contribute.
            </li>
            {snap?.systems_in_scope ? <li>Systems: {snap.systems_in_scope}</li> : null}
            {snap?.access_end_at ? (
              <li>Access end: {formatWhen(snap.access_end_at)}</li>
            ) : null}
          </ul>
        </>
      ) : (
        <>
          {snap?.name ? (
            <p className="esi-head-lead-apply__hint">
              Hi {snap.name}. Accept and submit below to record your signature.
            </p>
          ) : null}
          {snap?.compensation_summary ? (
            <p className="esi-head-lead-apply__hint">Compensation: {snap.compensation_summary}</p>
          ) : null}
        </>
      )}
      {snap?.status ? (
        <p className="esi-head-lead-apply__hint">Status: {snap.status}</p>
      ) : null}
      <label className="esi-careers-field esi-head-lead-apply__check">
        <input
          type="checkbox"
          checked={accepted}
          onChange={(e) => setAccepted(e.target.checked)}
          required
        />
        <span>
          I accept the {TEMP_ENGINEER_AGREEMENT.shortTitle} (including NDA),{" "}
          <Link href="/legal/terms">Terms</Link>, and{" "}
          <Link href="/legal/privacy">Privacy Policy</Link>. Everything Company shows me, and
          everything I write or contribute for this engagement, belongs to Aba, Inc (Esi). I will
          not use, sell, or commercialize that information.{" "}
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
        disabled={busy || !accepted}
        onClick={() => void sign()}
      >
        {busy ? "Submitting…" : "I accept · submit signature"}
      </button>
    </div>
  );
}
