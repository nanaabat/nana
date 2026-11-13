"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { pricingTiers, type PricingTierId } from "@/lib/pricing/tiers";
import {
  formatWaitlistDisplayPosition,
  waitlistDisplayPosition,
} from "@/lib/waitlist/display-position";
import {
  isMarketingWaitlistTierId,
  marketingWaitlistTierLabel,
} from "@/lib/waitlist/marketing-tiers";
import "@/app/admin-analytics.css";

type WaitlistSignup = {
  id: string;
  email: string;
  tier: string;
  user_id: string | null;
  created_at: string;
  referral_code: string | null;
  referred_by: string | null;
  queue_ordinal: number;
  referral_count?: number;
};

function tierLabel(tier: string): string {
  if (isMarketingWaitlistTierId(tier)) return marketingWaitlistTierLabel(tier);
  return pricingTiers[tier as PricingTierId]?.label ?? tier;
}

function csvCell(value: string): string {
  return `"${value.replaceAll('"', '""')}"`;
}

export function AdminWaitlistSignups() {
  const [signups, setSignups] = useState<WaitlistSignup[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [tier, setTier] = useState<"all" | string>("all");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/waitlist", { credentials: "include" });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? data.message ?? "Could not load waitlist signups");
        return;
      }
      const rows = (data.signups ?? []) as WaitlistSignup[];
      setSignups(rows);
      setTotal(typeof data.total === "number" ? data.total : rows.length);
    } catch {
      setError("Network error loading waitlist signups");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const tiers = useMemo(
    () => [...new Set(signups.map((signup) => signup.tier))].sort(),
    [signups],
  );
  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return signups.filter(
      (signup) =>
        (tier === "all" || signup.tier === tier) &&
        (!normalizedQuery || signup.email.toLowerCase().includes(normalizedQuery)),
    );
  }, [query, signups, tier]);
  const uniqueEmails = useMemo(
    () => new Set(signups.map((signup) => signup.email.toLowerCase())).size,
    [signups],
  );
  const signedInCount = useMemo(
    () => signups.filter((signup) => Boolean(signup.user_id)).length,
    [signups],
  );

  async function remove(signup: WaitlistSignup) {
    if (!confirm(`Delete ${signup.email} from the ${tierLabel(signup.tier)} waitlist?`)) return;
    setDeletingId(signup.id);
    setError(null);
    try {
      const response = await fetch("/api/admin/waitlist", {
        method: "DELETE",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: signup.id }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? data.message ?? "Could not delete waitlist signup");
        return;
      }
      setSignups((current) => current.filter((row) => row.id !== signup.id));
      setTotal((current) => Math.max(0, current - 1));
    } catch {
      setError("Network error deleting waitlist signup");
    } finally {
      setDeletingId(null);
    }
  }

  function exportCsv() {
    const rows = [
      [
        "email",
        "tier",
        "tier_label",
        "queue_ordinal",
        "waitlist_count",
        "shown_to_visitor",
        "referral_code",
        "referred_by",
        "signed_in",
        "created_at",
      ],
      ...filtered.map((signup) => [
        signup.email,
        signup.tier,
        tierLabel(signup.tier),
        String(signup.queue_ordinal),
        String(total),
        formatWaitlistDisplayPosition(
          waitlistDisplayPosition({
            ordinal: signup.queue_ordinal,
            email: signup.email,
            tier: signup.tier,
            referralCount: signup.referral_count ?? 0,
          }),
        ),
        signup.referral_code ?? "",
        signup.referred_by ?? "",
        signup.user_id ? "yes" : "no",
        signup.created_at,
      ]),
    ];
    const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `esi-pricing-waitlist-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <div className="esi-admin__stats">
        <div className="esi-admin-stat">
          <p className="esi-admin-stat__label">Signups</p>
          <p className="esi-admin-stat__value">{total}</p>
        </div>
        <div className="esi-admin-stat">
          <p className="esi-admin-stat__label">Unique emails</p>
          <p className="esi-admin-stat__value">{uniqueEmails}</p>
        </div>
        <div className="esi-admin-stat">
          <p className="esi-admin-stat__label">Plans requested</p>
          <p className="esi-admin-stat__value">{tiers.length}</p>
        </div>
        <div className="esi-admin-stat">
          <p className="esi-admin-stat__label">Signed-in users</p>
          <p className="esi-admin-stat__value">{signedInCount}</p>
        </div>
      </div>

      <div className="esi-admin__controls esi-admin-waitlist__controls">
        <label className="esi-admin-waitlist__field">
          <span>Search email</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="name@studio.com"
          />
        </label>
        <label className="esi-admin-waitlist__field">
          <span>Plan</span>
          <select value={tier} onChange={(event) => setTier(event.target.value as typeof tier)}>
            <option value="all">All plans</option>
            {tiers.map((tierId) => (
              <option key={tierId} value={tierId}>
                {tierLabel(tierId)}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="esi-admin__refresh" onClick={() => void load()} disabled={loading}>
          {loading ? "Loading..." : "Refresh"}
        </button>
        <button
          type="button"
          className="esi-admin__refresh"
          onClick={exportCsv}
          disabled={!filtered.length}
        >
          Export CSV
        </button>
      </div>

      {error ? (
        <p className="esi-admin__error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="esi-admin__panel esi-admin-waitlist__panel">
        <div className="esi-admin-waitlist__heading">
          <h2 className="esi-admin__panel-title">Pricing waitlist</h2>
          <span className="esi-admin-waitlist__count">
            {filtered.length} of {signups.length}
          </span>
        </div>
        {loading && !signups.length ? (
          <p className="esi-admin__empty">Loading...</p>
        ) : !filtered.length ? (
          <p className="esi-admin__empty">No waitlist signups in this view.</p>
        ) : (
          <div className="esi-admin-waitlist__table-wrap">
            <table className="esi-admin-waitlist__table">
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Plan</th>
                  <th>
                    Real queue
                    <span className="esi-admin-waitlist__th-note">Backend position of count</span>
                  </th>
                  <th>
                    Shown to visitor
                    <span className="esi-admin-waitlist__th-note">Public display number</span>
                  </th>
                  <th>Ref code</th>
                  <th>Referred by</th>
                  <th>Account</th>
                  <th>Joined</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((signup) => (
                  <tr key={signup.id}>
                    <td>{signup.email}</td>
                    <td>
                      <span className="esi-admin-waitlist__tier">{tierLabel(signup.tier)}</span>
                      <span className="esi-admin-waitlist__tier-id">{signup.tier}</span>
                    </td>
                    <td>
                      {signup.queue_ordinal} of {total}
                    </td>
                    <td>
                      {formatWaitlistDisplayPosition(
                        waitlistDisplayPosition({
                          ordinal: signup.queue_ordinal,
                          email: signup.email,
                          tier: signup.tier,
                          referralCount: signup.referral_count ?? 0,
                        }),
                      )}
                    </td>
                    <td>{signup.referral_code ?? "-"}</td>
                    <td>{signup.referred_by ?? "-"}</td>
                    <td>{signup.user_id ? "Signed in" : "Guest"}</td>
                    <td>{new Date(signup.created_at).toLocaleString()}</td>
                    <td>
                      <button
                        type="button"
                        className="esi-btn esi-btn--sm esi-btn--ghost"
                        onClick={() => void remove(signup)}
                        disabled={deletingId === signup.id}
                      >
                        {deletingId === signup.id ? "Deleting..." : "Delete"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
