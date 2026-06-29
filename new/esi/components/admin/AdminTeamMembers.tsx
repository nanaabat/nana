"use client";

import { useCallback, useEffect, useState } from "react";
import type { TeamAdminRow } from "@/lib/db/team-admins";

type Props = {
  adminEmail: string;
  isOgAdmin: boolean;
};

export function AdminTeamMembers({ adminEmail, isOgAdmin }: Props) {
  const [admins, setAdmins] = useState<TeamAdminRow[]>([]);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/team-admins", { credentials: "include" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not load team admins");
        return;
      }
      setAdmins(data.admins ?? []);
    } catch {
      setError("Network error loading team admins");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function addAdmin() {
    const next = email.trim();
    if (!next) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/team-admins", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: next }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not add admin");
        return;
      }
      setEmail("");
      setNotice(`Added ${next} to the admin team.`);
      await load();
    } catch {
      setError("Network error adding admin");
    } finally {
      setBusy(false);
    }
  }

  async function removeAdmin(target: string) {
    if (!confirm(`Remove ${target} from the admin team?`)) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/admin/team-admins?email=${encodeURIComponent(target)}`,
        { method: "DELETE", credentials: "include" }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not remove admin");
        return;
      }
      setNotice(`Removed ${target}.`);
      await load();
    } catch {
      setError("Network error removing admin");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="esi-admin-embedded">
      <div className="esi-admin__controls">
        <button type="button" className="esi-admin__refresh" onClick={() => void load()} disabled={loading}>
          {loading ? "Loading…" : "Refresh"}
        </button>
      </div>

      {notice ? <p className="esi-admin__notice">{notice}</p> : null}
      {error ? <p className="esi-admin__error">{error}</p> : null}

      <section className="esi-admin__panel">
        <h2 className="esi-admin__panel-title">Admin team</h2>
        <p className="esi-admin__panel-note">
          OG admins from <code>ESI_ADMIN_EMAILS</code> always have access. Signed in as{" "}
          <strong>{adminEmail}</strong>
          {isOgAdmin ? " (OG admin — can add/remove team members)" : " (added admin — view only)"}.
        </p>

        {loading && !admins.length ? (
          <p className="esi-admin__empty">Loading…</p>
        ) : !admins.length ? (
          <p className="esi-admin__empty">No admins configured.</p>
        ) : (
          <table className="esi-admin-beta-table">
            <thead>
              <tr>
                <th>Email</th>
                <th>Source</th>
                <th>Added</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {admins.map((row) => (
                <tr key={row.email}>
                  <td>{row.email}</td>
                  <td>
                    <span className={`esi-admin-beta-status is-${row.source === "env" ? "accepted" : "pending"}`}>
                      {row.source === "env" ? "OG · env" : "Team · DB"}
                    </span>
                  </td>
                  <td>{row.created_at ? new Date(row.created_at).toLocaleString() : "—"}</td>
                  <td className="esi-admin-beta-actions">
                    {row.source === "db" && isOgAdmin ? (
                      <button
                        type="button"
                        className="esi-admin-beta-btn is-reject"
                        disabled={busy}
                        onClick={() => void removeAdmin(row.email)}
                      >
                        Remove
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {isOgAdmin ? (
        <section className="esi-admin__panel">
          <h2 className="esi-admin__panel-title">Add team admin</h2>
          <p className="esi-admin__panel-note">
            Grant another email access to this console (Analytics, Changelog, Team news, Beta invites).
          </p>
          <div className="esi-admin-publish__form">
            <label>
              Email
              <input
                type="email"
                placeholder="teammate@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={busy}
              />
            </label>
            <div className="esi-admin-publish__form-actions">
              <button type="button" className="esi-btn esi-btn--primary" disabled={busy || !email.trim()} onClick={() => void addAdmin()}>
                Add admin
              </button>
            </div>
          </div>
        </section>
      ) : (
        <section className="esi-admin__panel esi-admin__panel--security">
          <p className="esi-admin__panel-note">
            Only OG admins listed in <code>ESI_ADMIN_EMAILS</code> can add or remove team members.
          </p>
        </section>
      )}
    </div>
  );
}
