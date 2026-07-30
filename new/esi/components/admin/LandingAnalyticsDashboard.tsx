"use client";

import { useCallback, useEffect, useState } from "react";
import type { LandingAnalyticsSummary } from "@/lib/db/landing-analytics";
import type { AppAnalyticsSummary } from "@/lib/db/app-analytics";
import type { BetaMetricsSummary } from "@/lib/db/analytics";
import { APP_SURFACE_LABELS } from "@/lib/analytics/app-surfaces";
import { AdminSubscriberActiveness } from "@/components/admin/AdminSubscriberActiveness";
import "@/app/admin-analytics.css";

type ApiPayload = {
  landing: LandingAnalyticsSummary | null;
  app: AppAnalyticsSummary | null;
  beta: BetaMetricsSummary | null;
};

function BarRow({
  label,
  value,
  max,
}: {
  label: string;
  value: number;
  max: number;
}) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="esi-admin-bar">
      <div className="esi-admin-bar__meta">
        <span className="esi-admin-bar__label">{label}</span>
        <span className="esi-admin-bar__value">{value.toLocaleString()}</span>
      </div>
      <div className="esi-admin-bar__track" aria-hidden>
        <div className="esi-admin-bar__fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  hint,
  accent,
}: {
  label: string;
  value: string;
  hint?: string;
  accent?: string;
}) {
  return (
    <div className="esi-admin-stat" style={accent ? ({ "--stat-accent": accent } as React.CSSProperties) : undefined}>
      <p className="esi-admin-stat__label">{label}</p>
      <p className="esi-admin-stat__value">{value}</p>
      {hint ? <p className="esi-admin-stat__hint">{hint}</p> : null}
    </div>
  );
}

function ColumnChart({ data }: { data: { day: string; count: number }[] }) {
  const max = data.reduce((m, d) => Math.max(m, d.count), 0);
  return (
    <div className="esi-admin-cols" role="img" aria-label="Daily page views">
      {data.map((row) => {
        const pct = max > 0 ? Math.round((row.count / max) * 100) : 0;
        const short = row.day.slice(5);
        return (
          <div key={row.day} className="esi-admin-cols__item" title={`${row.day}: ${row.count}`}>
            <span className="esi-admin-cols__value">{row.count}</span>
            <div className="esi-admin-cols__track">
              <div className="esi-admin-cols__fill" style={{ height: `${Math.max(pct, 2)}%` }} />
            </div>
            <span className="esi-admin-cols__label">{short}</span>
          </div>
        );
      })}
    </div>
  );
}

export function LandingAnalyticsDashboard({
  adminEmail,
  embedded = false,
}: {
  adminEmail: string;
  embedded?: boolean;
}) {
  const [days, setDays] = useState(7);
  const [data, setData] = useState<ApiPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/landing-analytics?days=${days}`, {
        credentials: "include",
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `Request failed (${res.status})`);
      }
      setData((await res.json()) as ApiPayload);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load analytics");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    void load();
  }, [load]);

  const landing = data?.landing;
  const app = data?.app;
  const beta = data?.beta;
  const maxSection =
    landing?.section_views.reduce((m, s) => Math.max(m, s.count), 0) ?? 0;
  const maxScroll =
    landing?.scroll_depth.reduce((m, s) => Math.max(m, s.count), 0) ?? 0;

  return (
    <div className={embedded ? "esi-admin-embedded" : "esi-admin"}>
      {embedded ? null : (
        <header className="esi-admin__hero">
          <p className="esi-admin__eyebrow">Team · Internal</p>
          <h1 className="esi-admin__title">Landing analytics</h1>
          <p className="esi-admin__lede">
            How visitors move through the marketing page sections, scroll depth, CTAs, and session
            paths. Signed in as {adminEmail}.
          </p>
        </header>
      )}
      <div className="esi-admin__controls">
          <label className="esi-admin__range">
            <span>Range</span>
            <select
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              aria-label="Analytics range"
            >
              <option value={7}>Last 7 days</option>
              <option value={14}>Last 14 days</option>
              <option value={30}>Last 30 days</option>
            </select>
          </label>
          <button type="button" className="esi-admin__refresh" onClick={() => void load()}>
            Refresh
          </button>
      </div>

      {loading ? <p className="esi-admin__status">Loading analytics…</p> : null}
      {error ? (
        <div className="esi-admin__error" role="alert">
          {error}
          <p className="esi-admin__error-hint">
            Ensure your email is in <code>ESI_ADMIN_EMAILS</code> (or added by an OG admin) and{" "}
            <code>SUPABASE_SERVICE_ROLE_KEY</code> is set. Run migrations{" "}
            <code>20260618120000</code> and <code>20260630140000</code>.
          </p>
        </div>
      ) : null}

      {!landing && !app && !loading && !error ? (
        <p className="esi-admin__empty">No analytics data yet visit the landing page or app surfaces.</p>
      ) : null}

      {app ? (
        <>
          <section className="esi-admin__panel" aria-labelledby="app-heading">
            <h2 id="app-heading" className="esi-admin__panel-title">
              App &amp; pricing surfaces
            </h2>
            <p className="esi-admin__panel-note">
              Page views across pricing, dashboard, time machine, pulse, billing, and every signed-in feature.
            </p>
            <div className="esi-admin__stats">
              <StatCard label="Total views" value={app.total_views.toLocaleString()} accent="#7aa2ff" />
              <StatCard label="Sessions" value={app.unique_sessions.toLocaleString()} accent="#8be0c2" />
              <StatCard
                label="Signed-in views"
                value={app.signed_in_views.toLocaleString()}
                accent="#d8b4fe"
              />
            </div>
          </section>

          <div className="esi-admin__grid">
            <section className="esi-admin__panel" aria-labelledby="surface-heading">
              <h2 id="surface-heading" className="esi-admin__panel-title">
                By surface
              </h2>
              {app.by_surface.length === 0 ? (
                <p className="esi-admin__empty">No app views yet.</p>
              ) : (
                app.by_surface.map((row) => (
                  <BarRow
                    key={row.surface}
                    label={APP_SURFACE_LABELS[row.surface as keyof typeof APP_SURFACE_LABELS] ?? row.surface}
                    value={row.count}
                    max={app.by_surface[0]?.count ?? 1}
                  />
                ))
              )}
            </section>

            <section className="esi-admin__panel" aria-labelledby="feature-heading">
              <h2 id="feature-heading" className="esi-admin__panel-title">
                By feature
              </h2>
              {app.by_feature.length === 0 ? (
                <p className="esi-admin__empty">No feature breakdown yet.</p>
              ) : (
                app.by_feature.map((row) => (
                  <BarRow
                    key={row.feature}
                    label={row.feature}
                    value={row.count}
                    max={app.by_feature[0]?.count ?? 1}
                  />
                ))
              )}
            </section>
          </div>

          {app.by_path.length > 0 ? (
            <section className="esi-admin__panel" aria-labelledby="paths-app-heading">
              <h2 id="paths-app-heading" className="esi-admin__panel-title">
                Top paths
              </h2>
              {app.by_path.map((row) => (
                <BarRow
                  key={row.path}
                  label={row.path}
                  value={row.count}
                  max={app.by_path[0]?.count ?? 1}
                />
              ))}
            </section>
          ) : null}
        </>
      ) : null}

      {landing ? (
        <>
          <section className="esi-admin__panel" aria-labelledby="landing-overview-heading">
            <h2 id="landing-overview-heading" className="esi-admin__panel-title">
              Landing page
            </h2>
            <div className="esi-admin__stats">
              <StatCard label="Unique visitors" value={landing.unique_visitors.toLocaleString()} accent="#7aa2ff" />
              <StatCard label="Sessions" value={landing.sessions.toLocaleString()} accent="#8be0c2" />
              <StatCard label="Page views" value={landing.page_views.toLocaleString()} accent="#d8b4fe" />
              <StatCard
                label="Avg session"
                value={
                  landing.avg_session_duration_sec != null
                    ? `${landing.avg_session_duration_sec}s`
                    : "-"
                }
                accent="#fbbf77"
              />
              <StatCard
                label="Signed-in visitors"
                value={landing.signed_in_visitors.toLocaleString()}
                hint="Visitors with an Esi account"
                accent="#f3a3c2"
              />
            </div>
          </section>

          {beta ? (
            <section className="esi-admin__panel" aria-labelledby="beta-heading">
              <h2 id="beta-heading" className="esi-admin__panel-title">
                Beta funnel
              </h2>
              <div className="esi-admin__beta-grid">
                <StatCard
                  label="Paid (Stripe)"
                  value={String(beta.paying_active)}
                  hint="Active seats with a Stripe subscription"
                />
                <StatCard
                  label="Waived / complimentary"
                  value={String(beta.complimentary_active ?? 0)}
                  hint="Active seats without Stripe (hardship / invite)"
                />
                <StatCard label="Gross MRR" value={`$${beta.gross_mrr_usd}`} />
                <StatCard label="Canceled (30d)" value={String(beta.canceled_last_30d)} />
              </div>
            </section>
          ) : null}

          <AdminSubscriberActiveness />

          <div className="esi-admin__grid">
            <section className="esi-admin__panel" aria-labelledby="sections-heading">
              <h2 id="sections-heading" className="esi-admin__panel-title">
                Section views
              </h2>
              <p className="esi-admin__panel-note">
                First time a section crosses 35% visibility in the viewport.
              </p>
              {landing.section_views.length === 0 ? (
                <p className="esi-admin__empty">No section views yet.</p>
              ) : (
                landing.section_views.map((row) => (
                  <BarRow key={row.section} label={row.section} value={row.count} max={maxSection} />
                ))
              )}
            </section>

            <section className="esi-admin__panel" aria-labelledby="scroll-heading">
              <h2 id="scroll-heading" className="esi-admin__panel-title">
                Scroll depth
              </h2>
              {landing.scroll_depth.map((row) => (
                <BarRow
                  key={row.depth}
                  label={`${row.depth}%`}
                  value={row.count}
                  max={maxScroll}
                />
              ))}
            </section>

            <section className="esi-admin__panel" aria-labelledby="cta-heading">
              <h2 id="cta-heading" className="esi-admin__panel-title">
                Top CTAs & nav
              </h2>
              {landing.top_ctas.length === 0 && landing.top_nav.length === 0 ? (
                <p className="esi-admin__empty">No clicks recorded yet.</p>
              ) : (
                <>
                  {landing.top_ctas.map((row) => (
                    <BarRow
                      key={`cta-${row.label}`}
                      label={row.label}
                      value={row.count}
                      max={landing.top_ctas[0]?.count ?? 1}
                    />
                  ))}
                  {landing.top_nav.map((row) => (
                    <BarRow
                      key={`nav-${row.label}`}
                      label={row.label}
                      value={row.count}
                      max={landing.top_nav[0]?.count ?? 1}
                    />
                  ))}
                </>
              )}
            </section>

            <section className="esi-admin__panel" aria-labelledby="chapters-heading">
              <h2 id="chapters-heading" className="esi-admin__panel-title">
                Chapter engagement
              </h2>
              {landing.chapter_enters.length === 0 ? (
                <p className="esi-admin__empty">No chapter views yet.</p>
              ) : (
                landing.chapter_enters.map((row) => (
                  <BarRow
                    key={row.chapter}
                    label={row.chapter}
                    value={row.count}
                    max={landing.chapter_enters[0]?.count ?? 1}
                  />
                ))
              )}
            </section>
          </div>

          <section className="esi-admin__panel" aria-labelledby="daily-heading">
            <h2 id="daily-heading" className="esi-admin__panel-title">
              Daily page views
            </h2>
            {landing.daily_views.length === 0 ? (
              <p className="esi-admin__empty">No daily data yet.</p>
            ) : (
              <ColumnChart data={landing.daily_views} />
            )}
          </section>

          <section className="esi-admin__panel" aria-labelledby="paths-heading">
            <h2 id="paths-heading" className="esi-admin__panel-title">
              Recent session paths
            </h2>
            <p className="esi-admin__panel-note">
              Section order per anonymous session (IDs truncated).
            </p>
            {landing.recent_paths.length === 0 ? (
              <p className="esi-admin__empty">No paths yet.</p>
            ) : (
              <ul className="esi-admin__paths">
                {landing.recent_paths.map((row) => (
                  <li key={`${row.session_id}-${row.started_at}`}>
                    <span className="esi-admin__path-time">
                      {new Date(row.started_at).toLocaleString()}
                    </span>
                    <span className="esi-admin__path-flow">{row.sections.join(" → ")}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="esi-admin__panel esi-admin__panel--security" aria-labelledby="security-heading">
            <h2 id="security-heading" className="esi-admin__panel-title">
              Security & privacy
            </h2>
            <ul className="esi-admin__security-list">
              <li>RLS enabled no direct client reads from Supabase</li>
              <li>Events ingested server-side with allowlisted names and sanitized props</li>
              <li>No IP addresses or raw user agents stored</li>
              <li>Anonymous visitor cookie (<code>esi_vid</code>) is httpOnly</li>
              <li>Dashboard gated by <code>ESI_ADMIN_EMAILS</code> team login</li>
              <li>Rate limited ingest endpoint (120 events / minute / IP)</li>
            </ul>
            {(landing.referrers.length > 0 || landing.themes.length > 0) && (
              <div className="esi-admin__meta-grid">
                {landing.referrers.length > 0 ? (
                  <div>
                    <h3 className="esi-admin__subhead">Referrers</h3>
                    {landing.referrers.map((r) => (
                      <p key={r.host} className="esi-admin__meta-line">
                        {r.host} · {r.count}
                      </p>
                    ))}
                  </div>
                ) : null}
                {landing.themes.length > 0 ? (
                  <div>
                    <h3 className="esi-admin__subhead">Theme</h3>
                    {landing.themes.map((t) => (
                      <p key={t.theme} className="esi-admin__meta-line">
                        {t.theme} · {t.count}
                      </p>
                    ))}
                  </div>
                ) : null}
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
