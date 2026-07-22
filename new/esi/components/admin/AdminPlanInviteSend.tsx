"use client";

import { useCallback, useEffect, useState } from "react";
import "@/app/admin-analytics.css";

type TierRow = {
  id: "pro-beta" | "pro-plus" | "plus";
  label: string;
  cohort: string;
  prefix: string;
  monthly_usd: number;
  available: number;
};

type Props = {
  adminEmail: string;
};

export function AdminPlanInviteSend({ adminEmail }: Props) {
  const [tiers, setTiers] = useState<TierRow[]>([]);
  const [emailConfigured, setEmailConfigured] = useState(false);
  const [email, setEmail] = useState("");
  const [tier, setTier] = useState<TierRow["id"]>("pro-beta");
  const [firstMonthFree, setFirstMonthFree] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/plan-invites");
      const data = await res.json();
      if (!res.ok) {
        setError(data.message ?? data.error ?? "Could not load plan invite pools");
        return;
      }
      setTiers(data.tiers ?? []);
      setEmailConfigured(Boolean(data.email_configured));
    } catch {
      setError("Network error loading plan invites");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (tier !== "pro-beta") setFirstMonthFree(false);
  }, [tier]);

  async function sendInvite() {
    const to = email.trim();
    if (!to) {
      setError("Enter an email address");
      return;
    }
    const offer =
      firstMonthFree && tier === "pro-beta" ? " (first month free)" : "";
    if (
      !confirm(
        `Send a ${tiers.find((t) => t.id === tier)?.label ?? tier} invite code${offer} to ${to}?`
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/admin/plan-invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send",
          email: to,
          tier,
          first_month_free: firstMonthFree && tier === "pro-beta",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message ?? data.error ?? "Could not send invite");
        return;
      }
      const again = data.already ? " (resent existing code)" : "";
      const freeNote = data.first_month_free ? " · first month free" : "";
      setSuccess(
        `Emailed ${data.invite_code} to ${to}${again}${freeNote}. Codes left: ${data.available?.[tier] ?? "-"}`
      );
      setEmail("");
      if (data.available) {
        setTiers((prev) =>
          prev.map((t) => ({
            ...t,
            available: typeof data.available[t.id] === "number" ? data.available[t.id] : t.available,
          }))
        );
      }
    } catch {
      setError("Network error sending invite");
    } finally {
      setBusy(false);
    }
  }

  async function mintFirstMonthFree() {
    if (
      !confirm(
        "Mint one Pro Beta first-month-free invite code? You can copy it; no email is sent."
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/admin/plan-invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mint_first_month_free" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message ?? data.error ?? "Could not mint code");
        return;
      }
      setSuccess(
        `First-month-free code: ${data.invite_code}. Checkout: ${data.checkout_path ?? "/checkout?product=pro-beta"}`
      );
      if (data.available) {
        setTiers((prev) =>
          prev.map((t) => ({
            ...t,
            available: typeof data.available[t.id] === "number" ? data.available[t.id] : t.available,
          }))
        );
      } else {
        await load();
      }
    } catch {
      setError("Network error minting code");
    } finally {
      setBusy(false);
    }
  }

  async function seedTier(tierId: TierRow["id"]) {
    if (!confirm(`Generate 25 unused ${tierId} invite codes into the database?`)) return;
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/admin/plan-invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "seed", tier: tierId, count: 25 }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message ?? data.error ?? "Could not seed codes");
        return;
      }
      setSuccess(`Seeded ${data.seeded} codes for ${tierId}. Sample: ${data.sample}`);
      if (data.available) {
        setTiers((prev) =>
          prev.map((t) => ({
            ...t,
            available: typeof data.available[t.id] === "number" ? data.available[t.id] : t.available,
          }))
        );
      } else {
        await load();
      }
    } catch {
      setError("Network error seeding codes");
    } finally {
      setBusy(false);
    }
  }

  const selected = tiers.find((t) => t.id === tier);

  return (
    <section className="esi-admin__panel esi-admin-plan-invite" aria-labelledby="plan-invite-title">
      <h2 id="plan-invite-title" className="esi-admin__panel-title">
        Send plan invite
      </h2>
      <p className="esi-admin__panel-note">
        Pick email + tier. We allocate one unused code and email the matching checkout link (same
        invite email style as beta). Signed in as {adminEmail}.
      </p>

      <div className="esi-admin-plan-invite__stats" role="list">
        {tiers.map((t) => (
          <div key={t.id} className="esi-admin-stat" role="listitem">
            <p className="esi-admin-stat__label">{t.label}</p>
            <p className="esi-admin-stat__value">{loading ? "…" : t.available}</p>
            <p className="esi-admin-stat__hint">
              {t.prefix}- · ${t.monthly_usd}/mo
            </p>
            <button
              type="button"
              className="esi-admin-plan-invite__seed"
              disabled={busy || loading}
              onClick={() => void seedTier(t.id)}
            >
              Seed +25
            </button>
          </div>
        ))}
        <div className="esi-admin-stat" role="listitem">
          <p className="esi-admin-stat__label">Email</p>
          <p className="esi-admin-stat__value">{emailConfigured ? "Ready" : "Off"}</p>
          {!emailConfigured ? (
            <p className="esi-admin-stat__hint">Set ESI_RESEND_API_KEY + ESI_EMAIL_FROM</p>
          ) : null}
        </div>
      </div>

      <div className="esi-admin-plan-invite__form">
        <label className="esi-admin-plan-invite__field">
          <span>Email</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="person@studio.com"
            autoComplete="off"
            disabled={busy}
          />
        </label>
        <label className="esi-admin-plan-invite__field">
          <span>Plan</span>
          <select
            value={tier}
            onChange={(e) => setTier(e.target.value as TierRow["id"])}
            disabled={busy || loading}
          >
            {tiers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label} ({t.available} left)
              </option>
            ))}
          </select>
        </label>
        {tier === "pro-beta" ? (
          <label className="esi-admin-plan-invite__field esi-admin-plan-invite__check">
            <span>
              <input
                type="checkbox"
                checked={firstMonthFree}
                onChange={(e) => setFirstMonthFree(e.target.checked)}
                disabled={busy || loading}
              />{" "}
              First month free (30-day trial)
            </span>
          </label>
        ) : null}
        <button
          type="button"
          className="esi-admin__refresh esi-admin-plan-invite__send"
          disabled={busy || loading || !emailConfigured}
          onClick={() => void sendInvite()}
        >
          {busy
            ? "Sending…"
            : selected
              ? `Email ${selected.label} code`
              : "Email invite code"}
        </button>
        <button
          type="button"
          className="esi-admin__refresh esi-admin-plan-invite__send"
          disabled={busy || loading}
          onClick={() => void mintFirstMonthFree()}
        >
          {busy ? "Minting…" : "Mint first-month-free code"}
        </button>
      </div>

      {error ? <p className="esi-admin__error">{error}</p> : null}
      {success ? <p className="esi-admin__notice">{success}</p> : null}
    </section>
  );
}
