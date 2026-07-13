"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminConsoleShell } from "@/components/admin/AdminConsoleShell";
import { getConsole } from "@/lib/admin/consoles";
import { describeAudience } from "@/lib/features/evaluate";
import { FEATURE_CONTINENTS } from "@/lib/geo/request-country";
import type {
  FeatureFlag,
  FeatureFlagGrant,
  FeatureRing,
  FeatureTravelStage,
} from "@/lib/db/feature-flags";

const RING_OPTIONS: { id: FeatureRing; label: string; blurb: string }[] = [
  { id: "off", label: "Off", blurb: "Hidden from everyone" },
  { id: "staff", label: "Staff", blurb: "Admins only" },
  { id: "allowlist", label: "Allowlist", blurb: "Staff + named emails" },
  { id: "beta", label: "Beta", blurb: "Staff + emails + paid beta" },
  { id: "public", label: "Public", blurb: "Everyone (still respects geo)" },
];

const STAGES: { id: FeatureTravelStage; label: string; hint: string }[] = [
  { id: "started", label: "Started", hint: "Work begun" },
  { id: "on_test", label: "esi-test", hint: "Live on developer stage" },
  { id: "on_beta", label: "p4x2q8", hint: "On admin preview" },
  { id: "rings_configured", label: "Rings set", hint: "Audience chosen" },
  { id: "on_prod", label: "tryesi.com", hint: "Promoted (record only)" },
];

const CONTINENT_LABELS: Record<string, string> = {
  NA: "North America",
  SA: "South America",
  EU: "Europe",
  AF: "Africa",
  AS: "Asia",
  OC: "Oceania",
};

function stageIndex(stage: FeatureTravelStage): number {
  return Math.max(0, STAGES.findIndex((s) => s.id === stage));
}

export function AdminFeatureRingsConsole({ adminEmail }: { adminEmail: string }) {
  const console = getConsole("products");
  const [flags, setFlags] = useState<FeatureFlag[]>([]);
  const [grants, setGrants] = useState<FeatureFlagGrant[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [grantEmail, setGrantEmail] = useState("");
  const [newKey, setNewKey] = useState("");
  const [newDesc, setNewDesc] = useState("");

  const load = useCallback(async () => {
    setError(null);
    const res = await fetch("/api/admin/feature-flags");
    const json = (await res.json()) as {
      flags?: FeatureFlag[];
      grants?: FeatureFlagGrant[];
      error?: string;
    };
    if (!res.ok) {
      setError(json.error || "Failed to load flags");
      return;
    }
    setFlags(json.flags ?? []);
    setGrants(json.grants ?? []);
    if (!selected && json.flags?.[0]) setSelected(json.flags[0].key);
  }, [selected]);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initial load only
  }, []);

  async function post(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/feature-flags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Update failed");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }

  const flag = flags.find((f) => f.key === selected) ?? null;
  const flagGrants = grants.filter((g) => g.flag_key === selected);
  const youSeeIt =
    flag &&
    flag.enabled &&
    flag.default_ring !== "off";

  return (
    <AdminConsoleShell console={console} adminEmail={adminEmail}>
      <div className="esi-admin__panel" style={{ margin: "0 1.25rem 2rem", padding: "1.25rem" }}>
        <p className="esi-admin__panel-title">Who can see each feature</p>
        <p className="esi-admin__lede" style={{ maxWidth: "52rem" }}>
          Two separate things: <strong>audience</strong> (this page) and{" "}
          <strong>website build</strong> (GitHub Promote). Changing a ring does not move tryesi.com.
          You are signed in as <strong>{adminEmail}</strong> — staff always see enabled features,
          even when a country list is set.
        </p>

        <ol
          className="esi-admin__lede"
          style={{
            margin: "16px 0 0",
            padding: "12px 12px 12px 2rem",
            background: "#f8fafc",
            border: "1px solid #e2e8f0",
            maxWidth: "52rem",
          }}
        >
          <li style={{ marginBottom: 6 }}>
            <strong>Enabled</strong> — kill switch. Off = nobody.
          </li>
          <li style={{ marginBottom: 6 }}>
            <strong>Ring</strong> — how wide identity access is (staff → allowlist → beta → public).
          </li>
          <li style={{ marginBottom: 6 }}>
            <strong>Geography</strong> — optional country/continent filter for non-staff. Empty =
            worldwide.
          </li>
          <li>
            <strong>Release travel</strong> — sticky notes for where the feature is in the train.
            Does not run Promote.
          </li>
        </ol>

        {error ? (
          <p style={{ color: "#b91c1c", marginTop: 12 }} role="alert">
            {error}
          </p>
        ) : null}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(200px, 260px) 1fr",
            gap: 24,
            marginTop: 22,
          }}
        >
          <aside>
            <p style={{ fontWeight: 600, marginBottom: 8, fontSize: 13 }}>Features</p>
            <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
              {flags.map((f) => {
                const active = f.key === selected;
                return (
                  <li key={f.key}>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setSelected(f.key)}
                      style={{
                        width: "100%",
                        textAlign: "left",
                        padding: "10px 12px",
                        marginBottom: 6,
                        border: active ? "2px solid #0f172a" : "1px solid #e2e8f0",
                        background: active ? "#0f172a" : "#fff",
                        color: active ? "#fff" : "#0f172a",
                        cursor: "pointer",
                        borderRadius: 4,
                      }}
                    >
                      <strong style={{ fontSize: 13 }}>{f.key}</strong>
                      <br />
                      <span style={{ fontSize: 11, opacity: 0.8 }}>
                        {f.enabled ? RING_OPTIONS.find((r) => r.id === f.default_ring)?.label : "Off"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <div style={{ marginTop: 18, borderTop: "1px solid #e2e8f0", paddingTop: 14 }}>
              <p style={{ fontWeight: 600, marginBottom: 8, fontSize: 13 }}>Add feature</p>
              <input
                placeholder="models.example"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                aria-label="New feature key"
                style={{ width: "100%", marginBottom: 6, padding: 8 }}
              />
              <input
                placeholder="Short description"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                aria-label="New feature description"
                style={{ width: "100%", marginBottom: 6, padding: 8 }}
              />
              <button
                type="button"
                className="esi-admin__refresh"
                disabled={busy || !newKey.trim()}
                onClick={() =>
                  void post({
                    action: "upsert",
                    key: newKey.trim(),
                    description: newDesc,
                    default_ring: "off",
                    enabled: true,
                  }).then(() => {
                    setSelected(newKey.trim().toLowerCase());
                    setNewKey("");
                    setNewDesc("");
                  })
                }
              >
                Create
              </button>
            </div>
          </aside>

          <div>
            {!flag ? (
              <p className="esi-admin__lede">Pick a feature on the left.</p>
            ) : (
              <>
                <header style={{ marginBottom: 16 }}>
                  <h2 style={{ margin: 0, fontSize: "1.25rem" }}>{flag.key}</h2>
                  <p className="esi-admin__lede" style={{ marginTop: 6 }}>
                    {flag.description || "No description yet."}
                  </p>
                </header>

                <div
                  style={{
                    padding: "12px 14px",
                    marginBottom: 20,
                    border: "1px solid #cbd5e1",
                    background: youSeeIt ? "#ecfdf5" : "#fef2f2",
                    borderRadius: 4,
                  }}
                  role="status"
                >
                  <p style={{ margin: 0, fontWeight: 600, fontSize: 14 }}>
                    {youSeeIt
                      ? "You (staff) can see this when it is wired in product code."
                      : "You cannot see this — turn Enabled on and set ring above Off."}
                  </p>
                  <p style={{ margin: "8px 0 0", fontSize: 13, lineHeight: 1.45 }}>
                    {describeAudience(flag)}
                  </p>
                </div>

                <section style={{ marginBottom: 22 }}>
                  <h3 style={{ fontSize: 14, margin: "0 0 8px" }}>1. Release travel</h3>
                  <p className="esi-admin__lede" style={{ marginBottom: 10, fontSize: 13 }}>
                    Tap where this feature is. This is a checklist for the team — it does not
                    deploy or promote.
                  </p>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {STAGES.map((s, i) => {
                      const active = i <= stageIndex(flag.travel_stage);
                      const current = s.id === flag.travel_stage;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void post({
                              action: "update",
                              key: flag.key,
                              travel_stage: s.id,
                            })
                          }
                          title={s.hint}
                          style={{
                            padding: "8px 12px",
                            borderRadius: 4,
                            border: current ? "2px solid #0f172a" : "1px solid #cbd5e1",
                            background: active ? "#0f172a" : "#fff",
                            color: active ? "#fff" : "#64748b",
                            fontSize: 12,
                            cursor: "pointer",
                          }}
                        >
                          {s.label}
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section style={{ marginBottom: 22 }}>
                  <h3 style={{ fontSize: 14, margin: "0 0 8px" }}>2. Kill switch</h3>
                  <label
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                      fontSize: 14,
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={flag.enabled}
                      disabled={busy}
                      onChange={(e) =>
                        void post({
                          action: "update",
                          key: flag.key,
                          enabled: e.target.checked,
                        })
                      }
                    />
                    Enabled — when off, nobody sees it (including staff)
                  </label>
                </section>

                <section style={{ marginBottom: 22 }}>
                  <h3 style={{ fontSize: 14, margin: "0 0 8px" }}>3. Who (ring)</h3>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
                      gap: 8,
                    }}
                  >
                    {RING_OPTIONS.map((r) => {
                      const on = flag.default_ring === r.id;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          disabled={busy || !flag.enabled}
                          onClick={() =>
                            void post({
                              action: "update",
                              key: flag.key,
                              default_ring: r.id,
                            })
                          }
                          style={{
                            textAlign: "left",
                            padding: "10px 12px",
                            border: on ? "2px solid #0f172a" : "1px solid #e2e8f0",
                            background: on ? "#f1f5f9" : "#fff",
                            cursor: flag.enabled ? "pointer" : "not-allowed",
                            borderRadius: 4,
                          }}
                        >
                          <strong style={{ fontSize: 13 }}>{r.label}</strong>
                          <br />
                          <span style={{ fontSize: 11, opacity: 0.75 }}>{r.blurb}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section style={{ marginBottom: 22 }}>
                  <h3 style={{ fontSize: 14, margin: "0 0 8px" }}>4. Where (geography)</h3>
                  <p className="esi-admin__lede" style={{ marginBottom: 10, fontSize: 13 }}>
                    Optional. Leave empty for worldwide. Staff and allowlisted emails skip this
                    filter. Best-effort IP — VPN can mis-locate.
                  </p>
                  <p style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Continents</p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
                    {FEATURE_CONTINENTS.map((c) => {
                      const on = flag.continents.includes(c);
                      return (
                        <label key={c} style={{ fontSize: 13, cursor: "pointer" }}>
                          <input
                            type="checkbox"
                            checked={on}
                            disabled={busy}
                            onChange={() => {
                              const next = on
                                ? flag.continents.filter((x) => x !== c)
                                : [...flag.continents, c];
                              void post({
                                action: "update",
                                key: flag.key,
                                continents: next,
                              });
                            }}
                          />{" "}
                          {CONTINENT_LABELS[c] ?? c}
                        </label>
                      );
                    })}
                  </div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 600 }}>
                    Countries (two-letter codes)
                    <input
                      defaultValue={flag.countries.join(", ")}
                      key={`countries-${flag.key}-${flag.countries.join(",")}`}
                      disabled={busy}
                      onBlur={(e) => {
                        const countries = e.target.value
                          .split(/[\s,]+/)
                          .map((s) => s.trim().toUpperCase())
                          .filter((s) => s.length === 2);
                        void post({ action: "update", key: flag.key, countries });
                      }}
                      style={{ display: "block", width: "100%", marginTop: 6, padding: 8 }}
                      placeholder="e.g. GH, US, GB"
                    />
                  </label>
                </section>

                <section>
                  <h3 style={{ fontSize: 14, margin: "0 0 8px" }}>5. Named people (email list)</h3>
                  <p className="esi-admin__lede" style={{ marginBottom: 10, fontSize: 13 }}>
                    Used for Allowlist and Beta rings. These people also skip geography.
                  </p>
                  <ul style={{ paddingLeft: 18, marginTop: 0 }}>
                    {flagGrants.length === 0 ? (
                      <li style={{ opacity: 0.6, fontSize: 13 }}>No emails yet</li>
                    ) : null}
                    {flagGrants.map((g) => (
                      <li key={g.id} style={{ marginBottom: 4, fontSize: 13 }}>
                        {g.email}{" "}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void post({ action: "revoke", grant_id: g.id })}
                          style={{ fontSize: 12 }}
                        >
                          remove
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                    <input
                      placeholder="email@example.com"
                      value={grantEmail}
                      onChange={(e) => setGrantEmail(e.target.value)}
                      style={{ flex: 1, padding: 8 }}
                      aria-label="Grant email"
                    />
                    <button
                      type="button"
                      className="esi-admin__refresh"
                      disabled={busy || !grantEmail.includes("@")}
                      onClick={() =>
                        void post({
                          action: "grant",
                          key: flag.key,
                          email: grantEmail,
                        }).then(() => setGrantEmail(""))
                      }
                    >
                      Add
                    </button>
                  </div>
                </section>
              </>
            )}
          </div>
        </div>
      </div>
    </AdminConsoleShell>
  );
}
