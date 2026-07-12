"use client";

import { useCallback, useEffect, useMemo, useState, Fragment } from "react";
import {
  ISSUE_PRODUCT_LABELS,
  ISSUE_SEVERITY_LABELS,
  ISSUE_STATUS_LABELS,
  ISSUE_STATUSES,
  type IssueStatus,
} from "@/lib/issues/types";
import { formatTestWindow, type TestWindow } from "@/lib/beta/join-beta-program";

type IssueRow = {
  id: string;
  title: string;
  severity: string;
  environment: string;
  product: string;
  status: string;
  reporter_email: string;
  reporter_name: string | null;
  pinned: boolean;
  created_at: string;
  summary: string | null;
  steps_to_reproduce: string | null;
  expected: string | null;
  actual: string | null;
  occurrence_count: number;
  fix_summary: string | null;
  fix_version: string | null;
};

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

function fmtBytes(n: number): string {
  if (!n) return "0 B";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function productLine(pv: Record<string, number> | undefined): string {
  const keys = ["echo", "inum", "orwrd", "mist"];
  const parts = keys
    .map((k) => `${k[0]!.toUpperCase()}:${pv?.[k] ?? 0}`)
    .join(" ");
  return parts;
}

type Panel = "queue" | "testers";

export function AdminIssueCare({ adminEmail }: { adminEmail: string }) {
  const [panel, setPanel] = useState<Panel>("queue");
  const [issues, setIssues] = useState<IssueRow[]>([]);
  const [testers, setTesters] = useState<TesterRow[]>([]);
  const [expandedTester, setExpandedTester] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selected, setSelected] = useState<IssueRow | null>(null);
  const [comments, setComments] = useState<
    { id: string; body: string; author_email: string | null; created_at: string; visible_to_reporter: boolean }[]
  >([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fixSummary, setFixSummary] = useState("");
  const [fixVersion, setFixVersion] = useState("");
  const [commentBody, setCommentBody] = useState("");
  const [commentVisible, setCommentVisible] = useState(true);

  const loadIssues = useCallback(async () => {
    setError(null);
    const res = await fetch("/api/admin/issues?view=issues");
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || "Could not load issues");
      return;
    }
    setIssues(data.issues ?? []);
  }, []);

  const loadTesters = useCallback(async () => {
    setError(null);
    const res = await fetch("/api/admin/issues?view=testers");
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || "Could not load testers");
      return;
    }
    setTesters(data.testers ?? []);
  }, []);

  const loadIssue = useCallback(async (id: string) => {
    const res = await fetch(`/api/admin/issues?id=${encodeURIComponent(id)}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || "Could not load issue");
      return;
    }
    setSelected(data.issue);
    setComments(data.comments ?? []);
    setFixSummary(data.issue?.fix_summary || "");
    setFixVersion(data.issue?.fix_version || "");
  }, []);

  useEffect(() => {
    void loadIssues();
    const q = new URLSearchParams(window.location.search).get("issue");
    if (q) {
      setSelectedId(q);
      void loadIssue(q);
    }
  }, [loadIssues, loadIssue]);

  useEffect(() => {
    if (panel === "testers") void loadTesters();
  }, [panel, loadTesters]);

  const openCounts = useMemo(
    () =>
      issues.filter((i) =>
        ["open", "triaging", "need_info", "in_progress"].includes(i.status),
      ).length,
    [issues],
  );

  async function setStatus(status: IssueStatus) {
    if (!selectedId) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/issues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "status",
          issueId: selectedId,
          status,
          fixSummary: status === "fixed" ? fixSummary : undefined,
          fixVersion: status === "fixed" ? fixVersion : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Update failed");
        return;
      }
      setSelected(data.issue);
      await loadIssues();
    } finally {
      setBusy(false);
    }
  }

  async function postComment() {
    if (!selectedId || !commentBody.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/issues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "comment",
          issueId: selectedId,
          body: commentBody,
          visibleToReporter: commentVisible,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Comment failed");
        return;
      }
      setCommentBody("");
      await loadIssue(selectedId);
    } finally {
      setBusy(false);
    }
  }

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
      await loadTesters();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="esi-admin__panel" style={{ padding: "1.25rem" }}>
      <div className="esi-admin__controls" style={{ marginBottom: "1rem" }}>
        <div className="esi-admin__range" role="tablist" aria-label="Issue Care panels">
          <button
            type="button"
            className={`esi-admin__refresh${panel === "queue" ? " is-active" : ""}`}
            onClick={() => setPanel("queue")}
          >
            Queue ({openCounts} open)
          </button>
          <button
            type="button"
            className={`esi-admin__refresh${panel === "testers" ? " is-active" : ""}`}
            onClick={() => setPanel("testers")}
          >
            Accepted testers
          </button>
          <button
            type="button"
            className="esi-admin__refresh"
            onClick={() => void (panel === "queue" ? loadIssues() : loadTesters())}
          >
            Refresh
          </button>
        </div>
        <span className="esi-admin__status" title={adminEmail}>
          Issue Care · admin only
        </span>
      </div>

      {error ? <p className="esi-admin__error">{error}</p> : null}

      {panel === "testers" ? (
        <div className="esi-admin__grid">
          <div className="esi-admin__panel" style={{ gridColumn: "1 / -1" }}>
            <div style={{ overflowX: "auto", width: "100%" }}>
            <table
              className="esi-admin-table"
              style={{ width: "100%", minWidth: 960, borderCollapse: "separate", borderSpacing: 0 }}
            >
              <thead>
                <tr>
                  <th align="left" style={{ padding: "8px 12px", whiteSpace: "nowrap" }}>Name</th>
                  <th align="left" style={{ padding: "8px 12px", whiteSpace: "nowrap" }}>Email</th>
                  <th align="left" style={{ padding: "8px 12px", whiteSpace: "nowrap" }}>Last active</th>
                  <th align="left" style={{ padding: "8px 12px", whiteSpace: "nowrap" }}>Prompt / reports</th>
                  <th align="left" style={{ padding: "8px 12px", whiteSpace: "nowrap" }}>Usage 7d</th>
                  <th align="right" style={{ padding: "8px 12px", whiteSpace: "nowrap" }}>Reports</th>
                  <th align="left" style={{ padding: "8px 12px", whiteSpace: "nowrap" }}>Status</th>
                  <th align="left" style={{ padding: "8px 12px", whiteSpace: "nowrap" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {testers.map((t) => {
                  const open = expandedTester === t.requestId;
                  const silent = !t.reportsThisWeek && !t.lastCheckinAt;
                  const statusLabel = t.discontinuedAt
                    ? "Discontinued"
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
                          background: silent && !t.discontinuedAt ? "rgba(180,80,40,0.06)" : undefined,
                        }}
                        onClick={() =>
                          setExpandedTester(open ? null : t.requestId)
                        }
                      >
                        <td style={{ padding: "10px 12px", verticalAlign: "top" }}>
                          {t.name || "—"}
                        </td>
                        <td style={{ padding: "10px 12px", verticalAlign: "top" }}>
                          <a
                            href={`/admin/application?q=${encodeURIComponent(t.email)}`}
                            onClick={(e) => e.stopPropagation()}
                          >
                            {t.email}
                          </a>
                        </td>
                        <td style={{ padding: "10px 12px", fontSize: 12, verticalAlign: "top", whiteSpace: "nowrap" }}>
                          {t.lastActiveAt ?
                            new Date(t.lastActiveAt).toLocaleString()
                          : "—"}
                        </td>
                        <td style={{ padding: "10px 12px", fontSize: 12, verticalAlign: "top" }}>
                          {t.lastPromptStage ?
                            `${t.lastPromptStage}${t.lastPromptAt ? ` · ${new Date(t.lastPromptAt).toLocaleDateString()}` : ""}`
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
                        </td>
                        <td
                          style={{ padding: "10px 12px", verticalAlign: "top" }}
                          onClick={(e) => e.stopPropagation()}
                        >
                          {!t.discontinuedAt ? (
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                              <button
                                type="button"
                                className="esi-admin__refresh"
                                disabled={busy}
                                onClick={() =>
                                  void sendTesterPrompt(t.requestId, "send_report_prompt")
                                }
                              >
                                Send report prompt
                              </button>
                              <button
                                type="button"
                                className="esi-admin__refresh"
                                disabled={busy}
                                onClick={() =>
                                  void sendTesterPrompt(t.requestId, "send_weekly_checkin")
                                }
                              >
                                Weekly check-in
                              </button>
                            </div>
                          ) : (
                            "—"
                          )}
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
                                  {t.testWindows.length ?
                                    t.testWindows.map(formatTestWindow).join("; ")
                                  : "—"}
                                </div>
                                <div>
                                  Ends:{" "}
                                  {t.programEndsAt ?
                                    new Date(t.programEndsAt).toLocaleDateString()
                                  : "—"}
                                  {t.subscriptionStatus ?
                                    ` · sub: ${t.subscriptionStatus}`
                                  : ""}
                                </div>
                                <div>
                                  Identity:{" "}
                                  {t.identityLinked ?
                                    `linked (${t.userId?.slice(0, 8)}…)`
                                  : "not linked — product/web/memory stay empty until they sign in"}
                                </div>
                              </div>

                              <div style={{ display: "grid", gap: 6 }}>
                                <div>
                                  <strong>What they use most</strong>
                                </div>
                                <div>
                                  {t.lovesMost?.length ? t.lovesMost.join(" · ") : "—"}
                                </div>
                                <div>
                                  Products 7d:{" "}
                                  {Object.keys(t.productViews7d || {}).length ?
                                    Object.entries(t.productViews7d)
                                      .sort((a, b) => b[1] - a[1])
                                      .map(([p, n]) => `${p}×${n}`)
                                      .join(", ")
                                  : "none"}
                                </div>
                                <div>
                                  Website views 7d: {t.webViews7d ?? 0}
                                </div>
                                <div>
                                  Top surfaces:{" "}
                                  {t.topSurfaces7d?.length ?
                                    t.topSurfaces7d
                                      .map(
                                        (s) =>
                                          `${s.surface}${s.feature ? `/${s.feature}` : ""}×${s.views}`,
                                      )
                                      .join(", ")
                                  : "none"}
                                </div>
                              </div>

                              <div style={{ display: "grid", gap: 6 }}>
                                <div>
                                  <strong>Echo / models (7d)</strong>
                                </div>
                                <div>
                                  Connects {t.echoConnects7d} · Records {t.echoRecords7d} ·
                                  Moments {t.moments7d}
                                </div>
                                <div>
                                  Events:{" "}
                                  {Object.keys(t.echoEvents7d || {}).length ?
                                    Object.entries(t.echoEvents7d)
                                      .sort((a, b) => b[1] - a[1])
                                      .slice(0, 8)
                                      .map(([e, n]) => `${e}×${n}`)
                                      .join(", ")
                                  : "none"}
                                </div>
                              </div>

                              <div style={{ display: "grid", gap: 6 }}>
                                <div>
                                  <strong>Memory / process</strong>
                                </div>
                                <div>
                                  Saving: {t.memorySaving ? "yes" : "no"} · Vaults{" "}
                                  {t.vaultCount} · Commits {t.commitCount} ·{" "}
                                  {fmtBytes(t.storageBytes ?? 0)}
                                </div>
                                <div>
                                  Last memory:{" "}
                                  {t.lastMemoryAt ?
                                    new Date(t.lastMemoryAt).toLocaleString()
                                  : "—"}
                                </div>
                                <div>
                                  Moments all-time: {t.momentsAllTime ?? 0}
                                </div>
                              </div>

                              <div style={{ display: "grid", gap: 6 }}>
                                <div>
                                  <strong>Reports & lounge</strong>
                                </div>
                                <div>
                                  By product:{" "}
                                  {Object.keys(t.reportsByProduct || {}).length ?
                                    Object.entries(t.reportsByProduct)
                                      .map(([p, n]) => `${p}:${n}`)
                                      .join(", ")
                                  : "none"}
                                </div>
                                <div>
                                  Check-in:{" "}
                                  {t.lastCheckinResponse ?
                                    `${t.lastCheckinResponse}${t.lastCheckinAt ? ` · ${new Date(t.lastCheckinAt).toLocaleDateString()}` : ""}`
                                  : "none"}
                                </div>
                                <div>
                                  Lounge: {t.loungeThreads ?? 0} threads ·{" "}
                                  {t.loungeReplies ?? 0} replies
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
                {!testers.length ? (
                  <tr>
                    <td colSpan={8} style={{ padding: "12px" }}>
                      No accepted testers yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
            </div>
          </div>
        </div>
      ) : (
        <div
          className="esi-admin__grid"
          style={{ gridTemplateColumns: "minmax(260px, 1fr) minmax(320px, 1.4fr)" }}
        >
          <div className="esi-admin__panel">
            <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {issues.map((issue) => (
                <li key={issue.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(issue.id);
                      void loadIssue(issue.id);
                    }}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      padding: "0.75rem 0.5rem",
                      border: "none",
                      borderBottom: "1px solid rgba(0,0,0,0.08)",
                      background:
                        selectedId === issue.id ? "rgba(0,0,0,0.04)" : "transparent",
                      cursor: "pointer",
                    }}
                  >
                    <div style={{ fontWeight: 600 }}>
                      {issue.pinned || issue.environment === "production" ? "[PROD] " : ""}
                      {issue.severity === "high" || issue.severity === "critical" ?
                        `[${issue.severity.toUpperCase()}] `
                      : ""}
                      {issue.title}
                    </div>
                    <div style={{ fontSize: 12, opacity: 0.7 }}>
                      {ISSUE_PRODUCT_LABELS[issue.product as keyof typeof ISSUE_PRODUCT_LABELS] ??
                        issue.product}{" "}
                      · {ISSUE_SEVERITY_LABELS[issue.severity as keyof typeof ISSUE_SEVERITY_LABELS] ??
                        issue.severity}{" "}
                      · {issue.reporter_email}
                      {issue.occurrence_count > 1 ? ` · ×${issue.occurrence_count}` : ""}
                    </div>
                  </button>
                </li>
              ))}
              {!issues.length ? (
                <li style={{ padding: "1rem", opacity: 0.7 }}>No reports yet.</li>
              ) : null}
            </ul>
          </div>

          <div className="esi-admin__panel">
            {!selected ? (
              <p className="esi-admin__lede">Select a report to triage.</p>
            ) : (
              <>
                <h2 style={{ marginTop: 0 }}>{selected.title}</h2>
                <p style={{ fontSize: 14 }}>
                  {selected.reporter_name ? `${selected.reporter_name} · ` : ""}
                  {selected.reporter_email}
                  {" · "}
                  {ISSUE_STATUS_LABELS[selected.status as IssueStatus] ?? selected.status}
                </p>
                {selected.summary ? <p>{selected.summary}</p> : null}
                {selected.steps_to_reproduce ? (
                  <p>
                    <strong>Steps:</strong> {selected.steps_to_reproduce}
                  </p>
                ) : null}
                {selected.expected ? (
                  <p>
                    <strong>Expected:</strong> {selected.expected}
                  </p>
                ) : null}
                {selected.actual ? (
                  <p>
                    <strong>Actual:</strong> {selected.actual}
                  </p>
                ) : null}

                <div className="esi-admin-mail__actions" style={{ flexWrap: "wrap", gap: 8 }}>
                  {ISSUE_STATUSES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      className="esi-admin__refresh"
                      disabled={busy || selected.status === s}
                      onClick={() => void setStatus(s)}
                    >
                      {ISSUE_STATUS_LABELS[s]}
                    </button>
                  ))}
                </div>

                <div style={{ marginTop: "1rem" }}>
                  <label>
                    Fix summary (emailed when marked fixed)
                    <textarea
                      value={fixSummary}
                      onChange={(e) => setFixSummary(e.target.value)}
                      rows={3}
                      style={{ width: "100%", display: "block", marginTop: 4 }}
                    />
                  </label>
                  <label>
                    Fix version
                    <input
                      value={fixVersion}
                      onChange={(e) => setFixVersion(e.target.value)}
                      style={{ width: "100%", display: "block", marginTop: 4 }}
                    />
                  </label>
                </div>

                <div style={{ marginTop: "1.25rem" }}>
                  <h3>Comments</h3>
                  <ul style={{ paddingLeft: "1.1rem" }}>
                    {comments.map((c) => (
                      <li key={c.id} style={{ marginBottom: 8 }}>
                        <div style={{ fontSize: 12, opacity: 0.7 }}>
                          {c.author_email || "team"} ·{" "}
                          {new Date(c.created_at).toLocaleString()}
                          {c.visible_to_reporter ? " · visible to reporter" : " · internal"}
                        </div>
                        <div style={{ whiteSpace: "pre-wrap" }}>{c.body}</div>
                      </li>
                    ))}
                  </ul>
                  <textarea
                    value={commentBody}
                    onChange={(e) => setCommentBody(e.target.value)}
                    rows={3}
                    placeholder="Comment or how to go about a fix / call note"
                    style={{ width: "100%" }}
                  />
                  <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 6 }}>
                    <input
                      type="checkbox"
                      checked={commentVisible}
                      onChange={(e) => setCommentVisible(e.target.checked)}
                    />
                    Email comment to reporter
                  </label>
                  <button
                    type="button"
                    className="esi-careers-hero-grid__cta"
                    disabled={busy || !commentBody.trim()}
                    onClick={() => void postComment()}
                    style={{ marginTop: 8 }}
                  >
                    Post comment
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
