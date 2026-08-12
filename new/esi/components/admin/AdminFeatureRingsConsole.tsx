"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminConsoleShell } from "@/components/admin/AdminConsoleShell";
import { getConsole } from "@/lib/admin/consoles";
import { describeAudience, nextPromoteIsPublic } from "@/lib/features/evaluate";
import { FEATURE_CONTINENTS } from "@/lib/geo/request-country";
import type {
  FeatureFlag,
  FeatureFlagGrant,
  FeatureRing,
  FeatureTravelStage,
} from "@/lib/db/feature-flags";
import type { FeaturePromoteAuditRow } from "@/lib/db/feature-promote-audit";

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
  const [audit, setAudit] = useState<FeaturePromoteAuditRow[]>([]);
  const [releaseOwner, setReleaseOwner] = useState(false);
  const [tryesiEvidence, setTryesiEvidence] = useState(false);
  const [tryesiEvidenceDetail, setTryesiEvidenceDetail] = useState("");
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
      audit?: FeaturePromoteAuditRow[];
      releaseOwner?: boolean;
      tryesiEvidence?: boolean;
      tryesiEvidenceDetail?: string;
      error?: string;
    };
    if (!res.ok) {
      setError(json.error || "Failed to load flags");
      return;
    }
    setFlags(json.flags ?? []);
    setGrants(json.grants ?? []);
    setAudit(json.audit ?? []);
    setReleaseOwner(Boolean(json.releaseOwner));
    setTryesiEvidence(Boolean(json.tryesiEvidence));
    setTryesiEvidenceDetail(json.tryesiEvidenceDetail ?? "");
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
  const youSeeIt = Boolean(flag && flag.enabled && flag.default_ring !== "off");
  const publicStepBlocked =
    Boolean(flag && nextPromoteIsPublic(flag)) &&
    (!releaseOwner || !tryesiEvidence);
  const publicRingBlocked = !releaseOwner || !tryesiEvidence;
  const flagAudit = audit.filter((a) => a.flag_key === selected).slice(0, 8);

  return (
    <AdminConsoleShell console={console} adminEmail={adminEmail}>
      <div className="esi-admin__panel esi-rings">
        <p className="esi-admin__panel-title">Who can see each feature</p>
        <p className="esi-admin__lede esi-rings__lede">
          Two separate things: <strong>Feature promote</strong> (audience on this page) and{" "}
          <strong>website build</strong> (GitHub Promote to tryesi.com). Feature promote does not
          move tryesi.com. You are signed in as <strong>{adminEmail}</strong>: staff always see
          enabled features, even when a country list is set. Editing applies to{" "}
          <strong>this host&apos;s Supabase</strong> (test on m7k9n2, prod on p4x2q8/tryesi).
        </p>

        <ol className="esi-rings__howto">
          <li>
            <strong>Enabled</strong>: kill switch. Off = nobody.
          </li>
          <li>
            <strong>Ring</strong>: how wide identity access is (staff to allowlist to beta to
            public).
          </li>
          <li>
            <strong>Geography</strong>: optional country/continent filter for non-staff. Empty =
            worldwide.
          </li>
          <li>
            <strong>Release travel</strong>: sticky notes for where the feature is in the train.
            Does not run Promote.
          </li>
        </ol>

        {error ? (
          <p className="esi-admin__error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="esi-rings__layout">
          <aside className="esi-rings__aside">
            <p className="esi-rings__aside-title">Features</p>
            <ul className="esi-rings__flag-list">
              {flags.map((f) => {
                const active = f.key === selected;
                return (
                  <li key={f.key}>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setSelected(f.key)}
                      className={
                        active ? "esi-rings__flag-btn is-active" : "esi-rings__flag-btn"
                      }
                    >
                      <strong>{f.key}</strong>
                      <span>
                        {f.enabled
                          ? RING_OPTIONS.find((r) => r.id === f.default_ring)?.label
                          : "Off"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="esi-rings__new">
              <p className="esi-rings__aside-title">Add feature</p>
              <input
                className="esi-rings__input"
                placeholder="models.example"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                aria-label="New feature key"
              />
              <input
                className="esi-rings__input"
                placeholder="Short description"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                aria-label="New feature description"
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

          <div className="esi-rings__main">
            {!flag ? (
              <p className="esi-admin__lede">Pick a feature on the left.</p>
            ) : (
              <>
                <header className="esi-rings__header">
                  <h2 className="esi-rings__key">{flag.key}</h2>
                  <p className="esi-admin__lede">
                    {flag.description || "No description yet."}
                  </p>
                </header>

                <div
                  className={
                    youSeeIt ? "esi-rings__status is-ok" : "esi-rings__status is-blocked"
                  }
                  role="status"
                >
                  <p className="esi-rings__status-title">
                    {youSeeIt
                      ? "You (staff) can see this when it is wired in product code."
                      : "You cannot see this: turn Enabled on and set ring above Off."}
                  </p>
                  <p className="esi-rings__status-body">{describeAudience(flag)}</p>
                </div>

                <section className="esi-rings__section">
                  <h3>0. Feature promote</h3>
                  <p className="esi-admin__lede">
                    One-click advance (travel, then audience ring). Rollback narrows audience or
                    kills the switch. This is per-feature GA — not GitHub Promote. Widening to{" "}
                    <strong>public</strong> requires a Feature release owner (
                    <code>ESI_FEATURE_RELEASE_OWNERS</code>) and a tryesi.com Promote stamp.
                  </p>
                  <p className="esi-admin__lede">
                    Tryesi evidence:{" "}
                    {tryesiEvidence ? "recorded" : "missing"}
                    {tryesiEvidenceDetail ? ` — ${tryesiEvidenceDetail}` : ""}. You are{" "}
                    {releaseOwner ? "" : "not "}a Feature release owner.
                  </p>
                  {publicStepBlocked ? (
                    <p className="esi-admin__error" role="status">
                      {!releaseOwner
                        ? "Next step is public: only Feature release owners may advance."
                        : "Next step is public: record a tryesi Promote stamp first (env ESI_LAST_TRYESI_PROMOTE_AT or “Record tryesi Promote”)."}
                    </p>
                  ) : null}
                  <div className="esi-rings__pills">
                    <button
                      type="button"
                      className="esi-admin__refresh"
                      disabled={busy || publicStepBlocked}
                      onClick={() =>
                        void post({ action: "feature_promote", key: flag.key })
                      }
                    >
                      Feature promote
                    </button>
                    <button
                      type="button"
                      className="esi-admin__refresh"
                      disabled={busy}
                      onClick={() =>
                        void post({ action: "feature_rollback", key: flag.key })
                      }
                    >
                      Rollback audience
                    </button>
                    {releaseOwner ? (
                      <button
                        type="button"
                        className="esi-admin__refresh"
                        disabled={busy}
                        title="Stamp that GitHub Promote aliased tryesi.com (prod DB evidence)"
                        onClick={() =>
                          void post({
                            action: "record_tryesi_promote",
                            note: "Manual stamp after GitHub Promote",
                          })
                        }
                      >
                        Record tryesi Promote
                      </button>
                    ) : null}
                  </div>
                </section>

                <section className="esi-rings__section">
                  <h3>1. Release travel</h3>
                  <p className="esi-admin__lede">
                    Tap where this feature is. Checklist only: does not deploy or alias tryesi.com.
                  </p>
                  <div className="esi-rings__pills">
                    {STAGES.map((s, i) => {
                      const reached = i <= stageIndex(flag.travel_stage);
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
                          className={[
                            "esi-rings__pill",
                            reached ? "is-reached" : "",
                            current ? "is-current" : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                        >
                          {s.label}
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="esi-rings__section">
                  <h3>2. Kill switch</h3>
                  <label className="esi-rings__check">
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
                    Enabled: when off, nobody sees it (including staff)
                  </label>
                </section>

                <section className="esi-rings__section">
                  <h3>3. Who (ring)</h3>
                  {publicRingBlocked && flag.default_ring !== "public" ? (
                    <p className="esi-admin__lede">
                      Public ring is locked until you are a Feature release owner and tryesi
                      Promote evidence exists.
                    </p>
                  ) : null}
                  <div className="esi-rings__ring-grid">
                    {RING_OPTIONS.map((r) => {
                      const on = flag.default_ring === r.id;
                      const blockPublic =
                        r.id === "public" &&
                        flag.default_ring !== "public" &&
                        publicRingBlocked;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          disabled={busy || !flag.enabled || blockPublic}
                          onClick={() =>
                            void post({
                              action: "update",
                              key: flag.key,
                              default_ring: r.id,
                            })
                          }
                          className={on ? "esi-rings__ring-card is-on" : "esi-rings__ring-card"}
                          title={
                            blockPublic
                              ? "Release owners + tryesi Promote stamp required"
                              : undefined
                          }
                        >
                          <strong>{r.label}</strong>
                          <span>{r.blurb}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="esi-rings__section">
                  <h3>4. Where (geography)</h3>
                  <p className="esi-admin__lede">
                    Optional. Leave empty for worldwide. Staff, allowlisted emails, and paid beta
                    members skip this filter. Best-effort IP (VPN can mis-locate).
                  </p>
                  <p className="esi-rings__field-label">Continents</p>
                  <div className="esi-rings__continents">
                    {FEATURE_CONTINENTS.map((c) => {
                      const on = flag.continents.includes(c);
                      return (
                        <label key={c} className="esi-rings__check">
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
                          />
                          {CONTINENT_LABELS[c] ?? c}
                        </label>
                      );
                    })}
                  </div>
                  <label className="esi-rings__field-label esi-rings__field-label--block">
                    Countries (two-letter codes)
                    <input
                      className="esi-rings__input"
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
                      placeholder="e.g. GH, US, GB"
                    />
                  </label>
                </section>

                <section className="esi-rings__section">
                  <h3>5. Feature promote audit</h3>
                  <p className="esi-admin__lede">
                    Recent Feature promote / rollback actions for this key (who, from→to, when).
                  </p>
                  <ul className="esi-rings__grants">
                    {flagAudit.length === 0 ? (
                      <li className="esi-rings__grants-empty">No Feature promote audit yet</li>
                    ) : null}
                    {flagAudit.map((a) => (
                      <li key={a.id}>
                        <strong>{a.action === "feature_rollback" ? "Rollback" : "Promote"}</strong>{" "}
                        by {a.actor_email}
                        {a.from_ring || a.to_ring
                          ? ` · ring ${a.from_ring ?? "—"} → ${a.to_ring ?? "—"}`
                          : ""}
                        {a.from_travel_stage || a.to_travel_stage
                          ? ` · travel ${a.from_travel_stage ?? "—"} → ${a.to_travel_stage ?? "—"}`
                          : ""}
                        {a.created_at ? ` · ${new Date(a.created_at).toLocaleString()}` : ""}
                        {a.summary ? ` — ${a.summary}` : ""}
                      </li>
                    ))}
                  </ul>
                </section>

                <section className="esi-rings__section">
                  <h3>6. Named people (email list)</h3>
                  <p className="esi-admin__lede">
                    Used for Allowlist and Beta rings. These people also skip geography.
                  </p>
                  <ul className="esi-rings__grants">
                    {flagGrants.length === 0 ? (
                      <li className="esi-rings__grants-empty">No emails yet</li>
                    ) : null}
                    {flagGrants.map((g) => (
                      <li key={g.id}>
                        {g.email}{" "}
                        <button
                          type="button"
                          className="esi-rings__link-btn"
                          disabled={busy}
                          onClick={() => void post({ action: "revoke", grant_id: g.id })}
                        >
                          remove
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div className="esi-rings__grant-row">
                    <input
                      className="esi-rings__input"
                      placeholder="email@example.com"
                      value={grantEmail}
                      onChange={(e) => setGrantEmail(e.target.value)}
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
