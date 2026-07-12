"use client";

import { useMemo, useState } from "react";

export function DesktopLinkConfirm({
  exchangeKeyHash,
  userEmail,
}: {
  exchangeKeyHash: string;
  userEmail: string;
}) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmEmail, setConfirmEmail] = useState("");

  const expected = userEmail.trim().toLowerCase();
  const emailMatches = confirmEmail.trim().toLowerCase() === expected;
  const fingerprint = useMemo(
    () => exchangeKeyHash.slice(0, 8).toUpperCase(),
    [exchangeKeyHash],
  );

  async function confirm() {
    if (!emailMatches) {
      setError("Type your exact account email to confirm this is you.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/desktop/auth/finalize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ exchange_key_hash: exchangeKeyHash }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(body?.error || "Could not link Desktop. Try again from the app.");
        return;
      }
      setDone(true);
      window.setTimeout(() => {
        try {
          window.close();
        } catch {
          /* ignore */
        }
      }, 800);
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <p style={{ marginTop: "1.25rem" }}>
        You’re connected. You can close this tab and return to Esi Desktop.
      </p>
    );
  }

  return (
    <div style={{ marginTop: "1.25rem" }}>
      <p className="esi-auth__legal" style={{ marginBottom: "0.75rem" }}>
        Request code <code>{fingerprint}</code>. Only continue if you started sign-in from Esi
        Desktop on a computer you control — ignore unexpected links.
      </p>
      <label className="esi-auth__legal" htmlFor="desktop-link-email" style={{ display: "block" }}>
        Type <strong>{expected}</strong> to confirm
      </label>
      <input
        id="desktop-link-email"
        type="email"
        autoComplete="off"
        value={confirmEmail}
        onChange={(e) => setConfirmEmail(e.target.value)}
        placeholder={expected}
        style={{
          display: "block",
          width: "100%",
          marginTop: "0.35rem",
          marginBottom: "0.85rem",
          padding: "0.55rem 0.65rem",
        }}
      />
      {error ? (
        <p role="alert" style={{ color: "#c44", marginBottom: "0.75rem" }}>
          {error}
        </p>
      ) : null}
      <button
        type="button"
        className="esi-auth__submit"
        disabled={busy || !emailMatches}
        onClick={() => void confirm()}
      >
        {busy ? "Linking…" : "Yes, link this computer"}
      </button>
    </div>
  );
}
