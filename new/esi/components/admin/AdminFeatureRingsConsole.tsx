"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminConsoleShell } from "@/components/admin/AdminConsoleShell";
import { getConsole } from "@/lib/admin/consoles";
import { FEATURE_CONTINENTS } from "@/lib/geo/request-country";
import type {
  FeatureFlag,
  FeatureFlagGrant,
  FeatureRing,
  FeatureTravelStage,
} from "@/lib/db/feature-flags";

const RINGS: FeatureRing[] = ["off", "staff", "allowlist", "beta", "public"];
const STAGES: { id: FeatureTravelStage; label: string }[] = [
  { id: "started", label: "Started" },
  { id: "on_test", label: "esi-test" },
  { id: "on_beta", label: "p4x2q8" },
  { id: "rings_configured", label: "Rings" },
  { id: "on_prod", label: "tryesi.com" },
];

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

  return (
    <AdminConsoleShell console={console} adminEmail={adminEmail}>
      <div className="esi-admin__panel" style={{ margin: "0 1.25rem 2rem", padding: "1.25rem" }}>
        <p className="esi-admin__panel-title">Feature rings & release travel</p>
        <p className="esi-admin__lede">
          Set who can see each product surface (ring + email + continent/country). Promote still
          happens in GitHub — this board only records travel and audience.
        </p>
        {error ? (
          <p style={{ color: "#b91c1c", marginTop: 12 }} role="alert">
            {error}
          </p>
        ) : null}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(200px, 280px) 1fr",
            gap: 20,
            marginTop: 18,
          }}
        >
          <div>
            <p style={{ fontWeight: 600, marginBottom: 8 }}>Flags</p>
            <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
              {flags.map((f) => (
                <li key={f.key}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setSelected(f.key)}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      padding: "8px 10px",
                      marginBottom: 4,
                      border:
                        f.key === selected ? "1px solid #0f172a" : "1px solid #e2e8f0",
                      background: f.key === selected ? "#f1f5f9" : "#fff",
                      cursor: "pointer",
                    }}
                  >
                    <strong>{f.key}</strong>
                    <br />
                    <span style={{ fontSize: 12, opacity: 0.75 }}>
                      {f.enabled ? f.default_ring : "disabled"} · {f.travel_stage}
                    </span>
                  </button>
                </li>
              ))}
            </ul>

            <div style={{ marginTop: 16, displayTop: "1px solid #e2e8f0", paddingTop: 12 }}>
              <p style={{ fontWeight: 600, marginBottom: 8 }}>New flag</p>
              <input
                placeholder="models.example"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                style={{ width: "100%", marginBottom: 6, padding: 8 }}
              />
              <input
                placeholder="Description"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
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
          </div>

          <div>
            {!flag ? (
              <p className="esi-admin__lede">Select a flag.</p>
            ) : (
              <>
                <p style={{ fontWeight: 600 }}>{flag.key}</p>
                <p className="esi-admin__lede">{flag.description || "No description"}</p>

                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "14px 0" }}>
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
                        title={`Mark ${s.label}`}
                        style={{
                          padding: "6px 10px",
                          borderRadius: 999,
                          border: current ? "2px solid #0f172a" : "1px solid #cbd5e1",
                          background: active ? "#0f172a" : "#f8fafc",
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

                <label style={{ display: "block", marginBottom: 10 }}>
                  <span style={{ fontSize: 13 }}>Enabled</span>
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
                    style={{ marginLeft: 8 }}
                  />
                </label>

                <label style={{ display: "block", marginBottom: 10 }}>
                  <span style={{ fontSize: 13 }}>Ring</span>
                  <select
                    value={flag.default_ring}
                    disabled={busy}
                    onChange={(e) =>
                      void post({
                        action: "update",
                        key: flag.key,
                        default_ring: e.target.value,
                      })
                    }
                    style={{ display: "block", marginTop: 4, padding: 8, minWidth: 180 }}
                  >
                    {RINGS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </label>

                <fieldset style={{ border: "1px solid #e2e8f0", padding: 12, marginBottom: 12 }}>
                  <legend style={{ padding: "0 6px", fontSize: 13 }}>Continents</legend>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                    {FEATURE_CONTINENTS.map((c) => {
                      const on = flag.continents.includes(c);
                      return (
                        <label key={c} style={{ fontSize: 13 }}>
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
                          {c}
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                <label style={{ display: "block", marginBottom: 12 }}>
                  <span style={{ fontSize: 13 }}>Countries (ISO, comma-separated)</span>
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
                    style={{ display: "block", width: "100%", marginTop: 4, padding: 8 }}
                    placeholder="GH, US, GB"
                  />
                </label>

                <p style={{ fontWeight: 600, marginTop: 16 }}>Email allowlist</p>
                <ul style={{ paddingLeft: 18 }}>
                  {flagGrants.length === 0 ? <li style={{ opacity: 0.6 }}>None</li> : null}
                  {flagGrants.map((g) => (
                    <li key={g.id} style={{ marginBottom: 4 }}>
                      {g.email}{" "}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void post({ action: "revoke", grant_id: g.id })
                        }
                        style={{ fontSize: 12 }}
                      >
                        revoke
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
                    Grant
                  </button>
                </div>

                <p style={{ fontSize: 12, opacity: 0.65, marginTop: 16 }}>
                  Empty continents + countries = no geo filter. Geo is best-effort IP (VPN can
                  mis-locate).
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </AdminConsoleShell>
  );
}
