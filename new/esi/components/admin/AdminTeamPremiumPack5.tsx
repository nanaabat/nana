"use client";

import { useState } from "react";
import "@/app/admin-analytics.css";

type MintResponse = {
  checkout_url?: string;
  invite_code?: string;
  seats?: number;
  monthly_usd?: number;
  message?: string;
  error?: string;
};

type Props = {
  adminEmail: string;
};

export function AdminTeamPremiumPack5({ adminEmail }: Props) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [last, setLast] = useState<MintResponse | null>(null);

  async function mintLink() {
    if (
      !confirm(
        "Mint a new single-use Core Plus · Team of 5 link? ($300/mo on Stripe, 5 seats). Anyone with the link can pay once."
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    setLast(null);
    try {
      const res = await fetch("/api/admin/team-premium-pack5", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: note.trim() || undefined }),
      });
      const data = (await res.json()) as MintResponse;
      if (!res.ok) {
        setError(data.message ?? data.error ?? "Could not mint link");
        return;
      }
      setLast(data);
      setNote("");
    } catch {
      setError("Network error");
    } finally {
      setBusy(false);
    }
  }

  async function copyUrl() {
    const url = last?.checkout_url;
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setError(null);
    } catch {
      setError("Could not copy — select the URL below and copy manually.");
    }
  }

  return (
    <section
      className="esi-admin__panel esi-admin-plan-invite"
      aria-labelledby="team-pack5-title"
    >
      <h2 id="team-pack5-title" className="esi-admin__panel-title">
        Team Core Plus · 5 seats ($300/mo)
      </h2>
      <p className="esi-admin__panel-note">
        Mint a one-time checkout link (TPACK invite). Customer pays $300/mo on Stripe (5 × $60,
        same Core Plus models as teams premium), then opens{" "}
        <strong>/account/members</strong> to name the team and invite people. Signed in as{" "}
        {adminEmail}.
      </p>

      <label className="esi-admin-plan-invite__field">
        <span>Note (optional, stored on invite)</span>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. Studio X pilot"
          disabled={busy}
        />
      </label>

      <button
        type="button"
        className="esi-admin__refresh esi-admin-plan-invite__send"
        disabled={busy}
        onClick={() => void mintLink()}
      >
        {busy ? "Minting…" : "Mint single-use team link"}
      </button>

      {error ? <p className="esi-admin__error">{error}</p> : null}

      {last?.checkout_url ? (
        <div className="esi-admin-plan-invite__form" style={{ marginTop: "1rem" }}>
          <p className="esi-admin__notice">
            Code <strong>{last.invite_code}</strong> · {last.seats} seats · ${last.monthly_usd}/mo
          </p>
          <p className="esi-admin__panel-note" style={{ wordBreak: "break-all" }}>
            {last.checkout_url}
          </p>
          <button type="button" className="esi-admin__refresh" onClick={() => void copyUrl()}>
            Copy checkout URL
          </button>
        </div>
      ) : null}
    </section>
  );
}
