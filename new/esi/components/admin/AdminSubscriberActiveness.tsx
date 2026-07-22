"use client";

import { useCallback, useEffect, useState } from "react";
import type { SubscriberActivenessSummary } from "@/lib/db/subscriber-activeness";

function accessLabel(kind: string): string {
  if (kind === "stripe") return "Paid (Stripe)";
  if (kind === "complimentary") return "Waived / complimentary";
  if (kind === "trial") return "Trial";
  return kind;
}

function relativeActive(iso: string | null): string {
  if (!iso) return "No activity yet";
  const ms = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(ms)) return "–";
  const hours = Math.floor(ms / 3600000);
  if (hours < 1) return "Active <1h ago";
  if (hours < 48) return `Active ${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `Active ${days}d ago`;
}

export function AdminSubscriberActiveness() {
  const [data, setData] = useState<SubscriberActivenessSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/subscriber-activeness", {
        credentials: "include",
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.message || `Failed (${res.status})`);
      }
      const body = (await res.json()) as SubscriberActivenessSummary;
      setData(body);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load activeness");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section className="esi-admin__panel" aria-labelledby="activeness-heading">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: "0.75rem",
          alignItems: "baseline",
          flexWrap: "wrap",
        }}
      >
        <h2 id="activeness-heading" className="esi-admin__panel-title">
          Subscriber activeness
        </h2>
        <button type="button" className="esi-admin__refresh" disabled={loading} onClick={() => void load()}>
          {loading ? "Loading…" : "Refresh"}
        </button>
      </div>
      <p className="esi-admin__panel-note">
        Paid and waived seats: last activity, Echo connects/records, and top Rhino commands (7d).
      </p>

      {error ? (
        <p className="esi-admin__empty" role="alert">
          {error}
        </p>
      ) : null}

      {data ? (
        <>
          <div className="esi-admin__beta-grid" style={{ marginBottom: "0.85rem" }}>
            <div className="esi-admin-stat">
              <p className="esi-admin-stat__label">Active seats</p>
              <p className="esi-admin-stat__value">{data.active_total}</p>
            </div>
            <div className="esi-admin-stat">
              <p className="esi-admin-stat__label">Paid (Stripe)</p>
              <p className="esi-admin-stat__value">{data.paying_stripe}</p>
            </div>
            <div className="esi-admin-stat">
              <p className="esi-admin-stat__label">Waived / complimentary</p>
              <p className="esi-admin-stat__value">{data.complimentary}</p>
            </div>
          </div>

          {data.top_commands_7d.length ? (
            <div style={{ marginBottom: "0.85rem" }}>
              <p className="esi-admin__panel-note" style={{ marginBottom: "0.4rem" }}>
                Top commands (all subscribers, 7d)
              </p>
              {data.top_commands_7d.slice(0, 8).map((row) => (
                <div
                  key={row.command}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: "0.5rem",
                    fontSize: "0.78rem",
                    color: "var(--admin-text)",
                    marginBottom: 4,
                  }}
                >
                  <span>{row.command}</span>
                  <span style={{ color: "var(--admin-muted)" }}>{row.count}</span>
                </div>
              ))}
            </div>
          ) : null}

          {!data.subscribers.length ? (
            <p className="esi-admin__empty">No active or trialing subscribers yet.</p>
          ) : (
            <div style={{ display: "grid", gap: "0.65rem" }}>
              {data.subscribers.map((s) => (
                <article
                  key={s.userId}
                  style={{
                    border: "1px solid var(--admin-border)",
                    borderRadius: "var(--esi-workspace-radius-sm, 0.55rem)",
                    padding: "0.75rem 0.85rem",
                    background: "var(--admin-bg, var(--admin-surface))",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: "0.5rem",
                      flexWrap: "wrap",
                      marginBottom: 6,
                    }}
                  >
                    <strong style={{ color: "var(--admin-text)", fontSize: "0.88rem" }}>
                      {s.email || s.handle || `${s.userId.slice(0, 8)}…`}
                    </strong>
                    <span style={{ fontSize: "0.72rem", color: "var(--admin-muted)" }}>
                      {accessLabel(s.accessKind)}
                      {s.product ? ` · ${s.product}` : ""}
                    </span>
                  </div>
                  <div
                    style={{
                      fontSize: "0.76rem",
                      color: "var(--admin-muted)",
                      display: "grid",
                      gap: 4,
                    }}
                  >
                    <div>
                      {relativeActive(s.lastActiveAt)}
                      {s.lastActiveAt
                        ? ` · ${new Date(s.lastActiveAt).toLocaleString()}`
                        : ""}
                    </div>
                    <div>
                      7d: {s.events7d} events · {s.connects7d} connects · {s.records7d}{" "}
                      records · {s.moments7d} moments
                    </div>
                    <div>
                      Commands:{" "}
                      {s.topCommands7d.length
                        ? s.topCommands7d
                            .slice(0, 6)
                            .map((c) => `${c.command}×${c.count}`)
                            .join(", ")
                        : "none recorded yet"}
                    </div>
                    {s.periodEnd ? (
                      <div>Period ends {new Date(s.periodEnd).toLocaleDateString()}</div>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      ) : loading ? (
        <p className="esi-admin__empty">Loading activeness…</p>
      ) : null}
    </section>
  );
}
