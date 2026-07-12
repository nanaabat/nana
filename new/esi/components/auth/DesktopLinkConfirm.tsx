"use client";

import { useState } from "react";

export function DesktopLinkConfirm({ exchangeKeyHash }: { exchangeKeyHash: string }) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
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
      {error ? (
        <p role="alert" style={{ color: "#c44", marginBottom: "0.75rem" }}>
          {error}
        </p>
      ) : null}
      <button
        type="button"
        className="esi-auth__submit"
        disabled={busy}
        onClick={() => void confirm()}
      >
        {busy ? "Linking…" : "Yes, link this computer"}
      </button>
    </div>
  );
}
