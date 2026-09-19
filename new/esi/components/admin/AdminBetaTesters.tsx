"use client";

import Link from "next/link";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { formatTestWindow, type TestWindow } from "@/lib/beta/join-beta-program";

type TesterRow = {
  requestId: string;
  email: string;
  name: string | null;
  userId: string | null;
  programStartsAt: string | null;
  programEndsAt: string | null;
  discontinuedAt: string | null;
  reportCount: number;
  openCount: number;
  testWindows: TestWindow[];
  reportsByProduct: Record<string, number>;
  reportsThisWeek: number;
  reportsToday: number;
  lastPromptAt: string | null;
  lastPromptStage: string | null;
  promptsThisWeek: number;
  lastCheckinAt: string | null;
  lastCheckinResponse: string | null;
  lastActiveAt: string | null;
  echoConnects7d: number;
  echoRecords7d: number;
  moments7d: number;
  topSurfaces7d: { surface: string; feature: string | null; views: number }[];
  subscriptionStatus: string | null;
  webViews7d: number;
  productViews7d: Record<string, number>;
  lovesMost: string[];
  echoEvents7d: Record<string, number>;
  topCommands7d?: { command: string; count: number }[];
  accessKind?: "stripe" | "complimentary" | "trial" | "none";
  vaultCount: number;
  commitCount: number;
  storageBytes: number;
  lastMemoryAt: string | null;
  memorySaving: boolean;
  momentsAllTime: number;
  loungeThreads: number;
  loungeReplies: number;
  identityLinked: boolean;
};

type Summary = {
  total: number;
  active: number;
  discontinued: number;
  silent: number;
};

type Filter = "all" | "active" | "silent" | "discontinued";

function fmtBytes(n: number): string {
  if (!n) return "0 B";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function productLine(pv: Record<string, number> | undefined): string {
  const keys = ["echo", "inum", "orwrd", "mist"];
  return keys.map((k) => `${k[0]!.toUpperCase()}:${pv?.[k] ?? 0}`).join(" ");
}

export function AdminBetaTesters({ adminEmail }: { adminEmail: string }) {
  const [testers, setTesters] = useState<TesterRow[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [expandedTester, setExpandedTester] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const res = await fetch("/api/admin/beta-testers?view=engagement", {
      credentials: "include",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.message || data.error || "Could not load beta testers");
      return;
    }
    setTesters(data.testers ?? []);
    setSummary(data.summary ?? null);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(() => {
    return testers.filter((t) => {
      if (filter === "active") return !t.discontinuedAt;
      if (filter === "discontinued") return Boolean(t.discontinuedAt);
      if (filter === "silent") {
        return !t.discontinuedAt && !t.reportsThisWeek && !t.lastCheckinAt;
      }
      return true;
    });
  }, [testers, filter]);

  async function sendTesterPrompt(
    requestId: string,
    action: "send_report_prompt" | "send_weekly_checkin",
  ) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/beta-engagement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, betaRequestId: requestId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || data.code || "Send failed");
        return;
      }
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function programAction(
    requestId: string,
    action: "discontinue" | "continue",
    opts?: { accessKind?: TesterRow["accessKind"] },
  ) {
    const confirmMsg =
      action === "discontinue"
        ? opts?.accessKind === "stripe"
          ? "Discontinue this tester's program? They still have a paid Stripe seat, so Echo/plan access stays until you cancel in Stripe. Issue Care prompts stop."
          : "Discontinue this tester's program month?"
        : "Continue this tester for another program month? Also renews their waived beta plan seat.";
    if (!window.confirm(confirmMsg)) return;
    setBusy(true);
    setError(null);
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/beta-requests/${requestId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || data.error || "Action failed");
        return;
      }
      setMsg(
        action === "discontinue"
          ? "Program discontinued"
          : "Program continued (plan seat renewed)",
      );
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function restoreExpiredAccess() {
    if (
      !window.confirm(
        "Restore plan access for all accepted testers who are still active but whose program window or waived seat has expired? Extends each by one month. Stripe-paid seats are left alone.",
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/beta-testers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ action: "restore_expired_access" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || data.error || "Restore failed");
        return;
      }
      const s = data.summary as
        | {
            scanned?: number;
            extended?: number;
            seats_synced?: number;
            skipped_stripe?: number;
            skipped_unlinked?: number;
            failed?: number;
          }
        | undefined;
      setMsg(
        s
          ? `Restored access: ${s.extended ?? 0} extended, ${s.seats_synced ?? 0} seats synced (${s.scanned ?? 0} scanned)`
          : "Restored expired tester access",
      );
      await load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="esi-admin__panel" style={{ padding: "1.25rem" }}>
      <div className="esi-admin__controls" style={{ marginBottom: "1rem", flexWrap: "wrap", gap: 8 }}>
        <div className="esi-admin__range" role="tablist" aria-label="Beta tester filters">
          {(
            [
              ["all", `All${summary ? ` (${summary.total})` : ""}`],
              ["active", `Active${summary ? ` (${summary.active})` : ""}`],
              ["silent", `Silent${summary ? ` (${summary.silent})` : ""}`],
              [
                "discontinued",
                `Discontinued${summary ? ` (${summary.discontinued})` : ""}`,
              ],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`esi-admin__refresh${filter === id ? " is-active" : ""}`}
              onClick={() => setFilter(id)}
            >
              {label}
            </button>
          ))}
          <button type="button" className="esi-admin__refresh" onClick={() => void load()}>
            Refresh
          </button>
          <button
            type="button"
            className="esi-admin__refresh"
            disabled={busy}
            onClick={() => void restoreExpiredAccess()}
          >
            Restore expired seats
          </button>
        </div>
        <span className="esi-admin__status" title={adminEmail}>
          Beta testers · tests Esi
        </span>
      </div>

      <p className="esi-admin__lede" style={{ marginBottom: "1rem" }}>
        Living roster for accepted testers: program windows, engagement, prompts. Intake stays in{" "}
        <Link href="/admin/application">Applications</Link> and{" "}
        <Link href="/admin/growth?panel=invites">Beta invites</Link>. Bugs live in{" "}
        <Link href="/admin/issues">Issues</Link>. Use{" "}
        <strong>Restore expired seats</strong> when waived testers lose plan access after a
        program month lapses without Continue. Stripe renewals auto-extend the program
        window when payment succeeds.
      </p>

      {error ? <p className="esi-admin__error">{error}</p> : null}
      {msg ? <p className="esi-admin__status">{msg}</p> : null}

      <div style={{ overflowX: "auto", width: "100%" }}>
        <table
          className="esi-admin-table"
          style={{ width: "100%", minWidth: 960, borderCollapse: "separate", borderSpacing: 0 }}
        >
          <thead>
            <tr>
              <th align="left" style={{ padding: "8px 12px", whiteSpace: "nowrap" }}>
                Name
              </th>
              <th align="left" style={{ padding: "8px 12px", whiteSpace: "nowrap" }}>
                Email
              </th>
              <th align="left" style={{ padding: "8px 12px", whiteSpace: "nowrap" }}>
                Last active
              </th>
              <th align="left" style={{ padding: "8px 12px", whiteSpace: "nowrap" }}>
                Prompt / reports
              </th>
              <th align="left" style={{ padding: "8px 12px", whiteSpace: "nowrap" }}>
                Usage 7d
              </th>
              <th align="right" style={{ padding: "8px 12px", whiteSpace: "nowrap" }}>
                Reports
              </th>
              <th align="left" style={{ padding: "8px 12px", whiteSpace: "nowrap" }}>
                Status
              </th>
              <th align="left" style={{ padding: "8px 12px", whiteSpace: "nowrap" }}>
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((t) => {
              const open = expandedTester === t.requestId;
              const silent = !t.reportsThisWeek && !t.lastCheckinAt;
              const statusLabel = t.discontinuedAt
                ? "Discontinued"
                : t.accessKind === "none" && t.identityLinked
                  ? "No plan"
                  : t.accessKind === "none" && !t.identityLinked
                    ? "Unlinked"
                    : silent
                      ? "Silent"
                      : "Active";
              const memShort = t.memorySaving
                ? `${t.vaultCount}v/${t.commitCount}c`
                : t.identityLinked
                  ? "no mem"
                  : "unlinked";
              return (
                <Fragment key={t.requestId}>
                  <tr
                    style={{
                      cursor: "pointer",
                      background:
                        t.discontinuedAt
                          ? undefined
                          : t.accessKind === "none"
                            ? "rgba(180,40,40,0.08)"
                            : silent
                              ? "rgba(180,80,40,0.06)"
                              : undefined,
                    }}
                    onClick={() => setExpandedTester(open ? null : t.requestId)}
                  >
                    <td style={{ padding: "10px 12px", verticalAlign: "top" }}>
                      {t.name || "–"}
                    </td>
                    <td style={{ padding: "10px 12px", verticalAlign: "top" }}>
                      <a
                        href={`/admin/application?q=${encodeURIComponent(t.email)}`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {t.email}
                      </a>
                    </td>
                    <td
                      style={{
                        padding: "10px 12px",
                        fontSize: 12,
                        verticalAlign: "top",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {t.lastActiveAt ? new Date(t.lastActiveAt).toLocaleString() : "–"}
                    </td>
                    <td style={{ padding: "10px 12px", fontSize: 12, verticalAlign: "top" }}>
                      {t.lastPromptStage
                        ? `${t.lastPromptStage}${t.lastPromptAt ? ` · ${new Date(t.lastPromptAt).toLocaleDateString()}` : ""}`
                        : "no prompt yet"}
                      <div style={{ opacity: 0.75, marginTop: 2 }}>
                        {t.reportsThisWeek} rpt/wk
                        {t.reportsToday ? ` · ${t.reportsToday} today` : ""}
                      </div>
                    </td>
                    <td
                      style={{
                        padding: "10px 12px",
                        fontSize: 11,
                        fontVariantNumeric: "tabular-nums",
                        verticalAlign: "top",
                        whiteSpace: "nowrap",
                      }}
                    >
                      <div>{productLine(t.productViews7d)}</div>
                      <div style={{ opacity: 0.75, marginTop: 2 }}>
                        web {t.webViews7d ?? 0} · {memShort}
                      </div>
                      <div style={{ opacity: 0.65, marginTop: 2 }}>
                        Echo {t.echoConnects7d}c/{t.echoRecords7d}r · {t.moments7d}m
                      </div>
                    </td>
                    <td
                      align="right"
                      style={{
                        padding: "10px 12px",
                        verticalAlign: "top",
                        whiteSpace: "nowrap",
                        minWidth: 72,
                      }}
                    >
                      {t.reportCount}
                      {t.openCount ? ` (${t.openCount} open)` : ""}
                    </td>
                    <td style={{ padding: "10px 12px", verticalAlign: "top" }}>
                      <span
                        style={{
                          display: "inline-block",
                          padding: "2px 8px",
                          borderRadius: 4,
                          border: "1px solid rgba(128,128,128,0.35)",
                          fontSize: 12,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {statusLabel}
                      </span>
                      {t.programEndsAt ? (
                        <div style={{ fontSize: 11, opacity: 0.7, marginTop: 4 }}>
                          ends {new Date(t.programEndsAt).toLocaleDateString()}
                        </div>
                      ) : null}
                    </td>
                    <td
                      style={{ padding: "10px 12px", verticalAlign: "top" }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {!t.discontinuedAt ? (
                          <>
                            <button
                              type="button"
                              className="esi-admin__refresh"
                              disabled={busy}
                              onClick={() =>
                                void sendTesterPrompt(t.requestId, "send_report_prompt")
                              }
                            >
                              Report prompt
                            </button>
                            <button
                              type="button"
                              className="esi-admin__refresh"
                              disabled={busy}
                              onClick={() =>
                                void sendTesterPrompt(t.requestId, "send_weekly_checkin")
                              }
                            >
                              Check-in
                            </button>
                            <button
                              type="button"
                              className="esi-admin__refresh"
                              disabled={busy}
                              onClick={() =>
                                void programAction(t.requestId, "discontinue", {
                                  accessKind: t.accessKind,
                                })
                              }
                            >
                              Discontinue
                            </button>
                            <button
                              type="button"
                              className="esi-admin__refresh"
                              disabled={busy}
                              onClick={() => void programAction(t.requestId, "continue")}
                            >
                              Continue month
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="esi-admin__refresh"
                            disabled={busy}
                            onClick={() => void programAction(t.requestId, "continue")}
                          >
                            Re-continue
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                  {open ? (
                    <tr>
                      <td colSpan={8} style={{ padding: "0.85rem 1rem", fontSize: 13 }}>
                        <div
                          style={{
                            display: "grid",
                            gap: "0.85rem",
                            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                          }}
                        >
                          <div style={{ display: "grid", gap: 6 }}>
                            <div>
                              <strong>Program</strong>
                            </div>
                            <div>
                              Windows:{" "}
                              {t.testWindows.length
                                ? t.testWindows.map(formatTestWindow).join("; ")
                                : "–"}
                            </div>
                            <div>
                              Ends:{" "}
                              {t.programEndsAt
                                ? new Date(t.programEndsAt).toLocaleDateString()
                                : "–"}
                              {t.subscriptionStatus ? ` · sub: ${t.subscriptionStatus}` : ""}
                              {t.accessKind && t.accessKind !== "none"
                                ? ` · ${t.accessKind === "stripe" ? "paid" : t.accessKind === "complimentary" ? "waived" : t.accessKind}`
                                : ""}
                            </div>
                            <div>
                              Identity:{" "}
                              {t.identityLinked
                                ? `linked (${t.userId?.slice(0, 8)}…)`
                                : "not linked"}
                            </div>
                          </div>
                          <div style={{ display: "grid", gap: 6 }}>
                            <div>
                              <strong>What they use most</strong>
                            </div>
                            <div>{t.lovesMost?.length ? t.lovesMost.join(" · ") : "–"}</div>
                            <div>
                              Products 7d:{" "}
                              {Object.keys(t.productViews7d || {}).length
                                ? Object.entries(t.productViews7d)
                                    .sort((a, b) => b[1] - a[1])
                                    .map(([p, n]) => `${p}×${n}`)
                                    .join(", ")
                                : "none"}
                            </div>
                            <div>Website views 7d: {t.webViews7d ?? 0}</div>
                          </div>
                          <div style={{ display: "grid", gap: 6 }}>
                            <div>
                              <strong>Echo / memory</strong>
                            </div>
                            <div>
                              Connects {t.echoConnects7d} · Records {t.echoRecords7d} · Moments{" "}
                              {t.moments7d}
                            </div>
                            <div>
                              Commands 7d:{" "}
                              {t.topCommands7d?.length
                                ? t.topCommands7d
                                    .slice(0, 6)
                                    .map((c) => `${c.command}×${c.count}`)
                                    .join(", ")
                                : "none"}
                            </div>
                            <div>
                              Saving: {t.memorySaving ? "yes" : "no"} · Vaults {t.vaultCount} ·
                              Commits {t.commitCount} · {fmtBytes(t.storageBytes ?? 0)}
                            </div>
                            <div>
                              Lounge: {t.loungeThreads ?? 0} threads · {t.loungeReplies ?? 0}{" "}
                              replies
                            </div>
                          </div>
                          <div style={{ display: "grid", gap: 6 }}>
                            <div>
                              <strong>Reports</strong>
                            </div>
                            <div>
                              By product:{" "}
                              {Object.keys(t.reportsByProduct || {}).length
                                ? Object.entries(t.reportsByProduct)
                                    .map(([p, n]) => `${p}:${n}`)
                                    .join(", ")
                                : "none"}
                            </div>
                            <div>
                              Check-in:{" "}
                              {t.lastCheckinResponse
                                ? `${t.lastCheckinResponse}${t.lastCheckinAt ? ` · ${new Date(t.lastCheckinAt).toLocaleDateString()}` : ""}`
                                : "none"}
                            </div>
                            {t.openCount > 0 ? (
                              <Link href="/admin/issues">Open issues console →</Link>
                            ) : null}
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              );
            })}
            {!visible.length ? (
              <tr>
                <td colSpan={8} style={{ padding: "12px" }}>
                  No testers in this filter.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
