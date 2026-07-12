"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { TeamAdminRow } from "@/lib/db/team-admins";
import {
  accessProfileForSource,
  addConfirmMessage,
  ADMIN_NEVER_GETS,
  capabilityLabel,
  removeConfirmMessage,
  SECURITY_AFTER_ADD,
  SECURITY_BEFORE_ADD,
  SECURITY_DURING_ADD,
  type AdminCapability,
} from "@/lib/admin/team-access";

type RosterAdmin = TeamAdminRow & {
  access?: {
    level: string;
    label: string;
    short: string;
    capabilities: AdminCapability[];
  };
};

type Props = {
  adminEmail: string;
  isOgAdmin: boolean;
};

const EDITABLE_CAPS: AdminCapability[] = [
  "admin_console",
  "landing_analytics",
  "app_analytics",
  "company_finance",
  "beta_program",
  "beta_invites",
  "beta_testers",
  "issue_care",
  "people_ops",
  "changelog_publish",
  "team_blog_publish",
  "view_team_roster",
];

function SecurityChecklist({
  title,
  items,
  id,
}: {
  title: string;
  items: { id: string; title: string; detail: string }[];
  id: string;
}) {
  return (
    <section className="esi-admin__panel esi-admin__panel--security" aria-labelledby={id}>
      <h2 id={id} className="esi-admin__panel-title">
        {title}
      </h2>
      <ul className="esi-admin__security-list esi-admin__security-list--detailed">
        {items.map((item) => (
          <li key={item.id}>
            <strong>{item.title}</strong>
            <span className="esi-admin__security-detail">{item.detail}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function AccessBadges({
  source,
  capabilities,
}: {
  source: "env" | "db";
  capabilities?: AdminCapability[];
}) {
  const profile = accessProfileForSource(source);
  const caps = capabilities?.length ? capabilities : profile.capabilities;
  return (
    <div className="esi-admin-access">
      <p className="esi-admin-access__level">
        <span className={`esi-admin-access__badge is-${profile.level}`}>{profile.label}</span>
        <span className="esi-admin-access__short">
          {capabilities?.length ? `Custom (${caps.length} caps)` : profile.short}
        </span>
      </p>
      <ul className="esi-admin-access__caps" aria-label={`Access for ${profile.label}`}>
        {caps.map((cap) => (
          <li key={cap}>{capabilityLabel(cap)}</li>
        ))}
      </ul>
      <p className="esi-admin-access__meta">
        Configured in <code>{profile.configuredIn}</code>
        {profile.canManageRoster ? " · Can add/remove team admins" : " · Cannot change roster"}
        {profile.removableViaUi ? " · Removable here" : " · Remove via env/Vercel only"}
      </p>
    </div>
  );
}

export function AdminTeamMembers({ adminEmail, isOgAdmin }: Props) {
  const [admins, setAdmins] = useState<RosterAdmin[]>([]);
  const [email, setEmail] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [draftCaps, setDraftCaps] = useState<AdminCapability[]>([]);

  const viewerProfile = useMemo(
    () => accessProfileForSource(isOgAdmin ? "env" : "db"),
    [isOgAdmin],
  );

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
    if (!next || !acknowledged) return;
    if (!confirm(addConfirmMessage(next))) return;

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
      setAcknowledged(false);
      setNotice(
        `Added ${next}. They should sign in with that exact email, open /admin, and confirm Analytics + publishing tabs. Remove access here when they offboard.`
      );
      await load();
    } catch {
      setError("Network error adding admin");
    } finally {
      setBusy(false);
    }
  }

  async function removeAdmin(target: string) {
    if (!confirm(removeConfirmMessage(target))) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/admin/team-admins?email=${encodeURIComponent(target)}`,
        { method: "DELETE", credentials: "include" },
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not remove admin");
        return;
      }
      setNotice(`Removed ${target}. Admin console access revoked immediately. Their Esi account remains.`);
      await load();
    } catch {
      setError("Network error removing admin");
    } finally {
      setBusy(false);
    }
  }

  function startEditCaps(row: RosterAdmin) {
    const caps =
      row.access?.capabilities?.length ?
        row.access.capabilities
      : accessProfileForSource("db").capabilities;
    setEditing(row.email);
    setDraftCaps(caps.filter((c) => EDITABLE_CAPS.includes(c)));
  }

  async function saveCaps(target: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/team-admins", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: target, capabilities: draftCaps }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not update capabilities");
        return;
      }
      setNotice(`Updated capabilities for ${target}.`);
      setEditing(null);
      await load();
    } catch {
      setError("Network error updating capabilities");
    } finally {
      setBusy(false);
    }
  }

  async function resetCaps(target: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/team-admins", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: target, capabilities: null }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not reset capabilities");
        return;
      }
      setNotice(`Reset ${target} to default team capabilities.`);
      setEditing(null);
      await load();
    } catch {
      setError("Network error resetting capabilities");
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
        <h2 className="esi-admin__panel-title">Your access</h2>
        <p className="esi-admin__panel-note">
          Signed in as <strong>{adminEmail}</strong>.
        </p>
        <AccessBadges source={isOgAdmin ? "env" : "db"} />
      </section>

      <section className="esi-admin__panel esi-admin__panel--security">
        <h2 className="esi-admin__panel-title">What admins never receive</h2>
        <ul className="esi-admin__security-list">
          {ADMIN_NEVER_GETS.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>

      {isOgAdmin ? <SecurityChecklist id="before-add" title="Before you add someone" items={SECURITY_BEFORE_ADD} /> : null}

      <section className="esi-admin__panel">
        <h2 className="esi-admin__panel-title">Admin team roster</h2>
        <p className="esi-admin__panel-note">
          OG admins (<code>ESI_ADMIN_EMAILS</code>) always have access. Team admins are stored in the database.
          {viewerProfile.canManageRoster
            ? " You can add or remove team admins below."
            : " Only OG admins can change this roster."}
        </p>

        {loading && !admins.length ? (
          <p className="esi-admin__empty">Loading…</p>
        ) : !admins.length ? (
          <p className="esi-admin__empty">No admins configured.</p>
        ) : (
          <div className="esi-admin-roster">
            {admins.map((row) => (
              <article key={row.email} className="esi-admin-roster__card">
                <div className="esi-admin-roster__head">
                  <div>
                    <p className="esi-admin-roster__email">{row.email}</p>
                    <p className="esi-admin-roster__meta">
                      <span className={`esi-admin-beta-status is-${row.source === "env" ? "accepted" : "pending"}`}>
                        {row.source === "env" ? "OG · env" : "Team · DB"}
                      </span>
                      {row.created_at ? (
                        <span>Added {new Date(row.created_at).toLocaleString()}</span>
                      ) : (
                        <span>Founding admin (env)</span>
                      )}
                    </p>
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {row.source === "db" && isOgAdmin ? (
                      <>
                        <button
                          type="button"
                          className="esi-admin__refresh"
                          disabled={busy}
                          onClick={() => startEditCaps(row)}
                        >
                          Edit capabilities
                        </button>
                        <button
                          type="button"
                          className="esi-admin-beta-btn is-reject"
                          disabled={busy}
                          onClick={() => void removeAdmin(row.email)}
                        >
                          Remove access
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>
                <AccessBadges
                  source={row.source}
                  capabilities={row.access?.capabilities}
                />
                {editing === row.email ? (
                  <div style={{ marginTop: 12, display: "grid", gap: 8 }}>
                    <p className="esi-admin__panel-note" style={{ margin: 0 }}>
                      Toggle Issue Care and other capabilities for this team admin.
                    </p>
                    <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6 }}>
                      {EDITABLE_CAPS.map((cap) => {
                        const on = draftCaps.includes(cap);
                        return (
                          <li key={cap}>
                            <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}>
                              <input
                                type="checkbox"
                                checked={on}
                                onChange={() =>
                                  setDraftCaps((prev) =>
                                    on ? prev.filter((c) => c !== cap) : [...prev, cap],
                                  )
                                }
                              />
                              {capabilityLabel(cap)}
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="esi-btn esi-btn--primary"
                        disabled={busy}
                        onClick={() => void saveCaps(row.email)}
                      >
                        Save capabilities
                      </button>
                      <button
                        type="button"
                        className="esi-admin__refresh"
                        disabled={busy}
                        onClick={() => void resetCaps(row.email)}
                      >
                        Reset to defaults
                      </button>
                      <button
                        type="button"
                        className="esi-admin__refresh"
                        disabled={busy}
                        onClick={() => setEditing(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </section>

      {isOgAdmin ? (
        <>
          <SecurityChecklist id="during-add" title="What happens when you add them" items={SECURITY_DURING_ADD} />

          <section className="esi-admin__panel">
            <h2 className="esi-admin__panel-title">Add team admin</h2>
            <p className="esi-admin__panel-note">
              Grants <strong>Team admin</strong> access: full console and publishing, but no roster control.
            </p>
            <AccessBadges source="db" />
            <div className="esi-admin-publish__form">
              <label>
                Work email (must match their Esi sign-in)
                <input
                  type="email"
                  placeholder="teammate@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={busy}
                  autoComplete="off"
                />
              </label>
              <label className="esi-admin-access__ack">
                <input
                  type="checkbox"
                  checked={acknowledged}
                  onChange={(e) => setAcknowledged(e.target.checked)}
                  disabled={busy}
                />
                <span>
                  I verified their identity, confirmed they need this access, and they will sign in with this
                  exact email (MFA encouraged).
                </span>
              </label>
              <div className="esi-admin-publish__form-actions">
                <button
                  type="button"
                  className="esi-btn esi-btn--primary"
                  disabled={busy || !email.trim() || !acknowledged}
                  onClick={() => void addAdmin()}
                >
                  Add admin
                </button>
              </div>
            </div>
          </section>

          <SecurityChecklist id="after-add" title="After they&apos;re added" items={SECURITY_AFTER_ADD} />
        </>
      ) : (
        <section className="esi-admin__panel esi-admin__panel--security">
          <h2 className="esi-admin__panel-title">Roster changes</h2>
          <p className="esi-admin__panel-note">
            Only OG admins in <code>ESI_ADMIN_EMAILS</code> can add or remove team members. Ask an OG admin if
            someone new needs access or should be removed.
          </p>
        </section>
      )}
    </div>
  );
}
