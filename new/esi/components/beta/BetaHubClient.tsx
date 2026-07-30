"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BETA_REPORT_QUICK_CHIPS,
  ISSUE_CATEGORIES,
  ISSUE_CATEGORY_LABELS,
  ISSUE_ENVIRONMENTS,
  ISSUE_PRODUCT_LABELS,
  ISSUE_PRODUCTS,
  ISSUE_SEVERITIES,
  ISSUE_SEVERITY_LABELS,
  ISSUE_STATUS_LABELS,
  type IssueCategory,
  type IssueProduct,
} from "@/lib/issues/types";
import { TestHoursEditor } from "@/components/issues/TestHoursEditor";
import { BETA_AGREEMENT } from "@/lib/legal/beta-program-agreements";

type Tab = "todos" | "hours" | "agreement" | "report" | "submissions" | "lead";

type AgreementSnapshot = {
  status: string;
  signed_at: string | null;
  agreement_version: string;
  current_version: string;
  doc_href: string;
  db_status: string;
  request_status: string | null;
};

type IssueRow = {
  id: string;
  title: string;
  status: string;
  severity: string;
  product: string;
  category?: string;
  created_at: string;
  summary: string | null;
  fix_summary?: string | null;
  fix_version?: string | null;
  attachment_count?: number;
};

type TodoRow = {
  id: string;
  template_key: string;
  title: string;
  description: string | null;
  status: string;
  due_on: string | null;
  urgent: boolean;
  sort_order: number;
  ephemeral?: boolean;
};

type TodosBundle = {
  todos: TodoRow[];
  testing_day: string | null;
  testing_day_label: string | null;
  days_until_testing: number | null;
  upcoming_meeting: { starts_at: string; booking_kind: string } | null;
  db_status: string;
};

export function BetaHubClient({
  isLead = false,
  isStaff = false,
}: {
  isLead?: boolean;
  isStaff?: boolean;
}) {
  const showLead = isLead || isStaff;
  const [tab, setTab] = useState<Tab>("todos");
  const [agreement, setAgreement] = useState<AgreementSnapshot | null>(null);
  const [issues, setIssues] = useState<IssueRow[]>([]);
  const [testerTodos, setTesterTodos] = useState<TodosBundle | null>(null);
  const [leadTodos, setLeadTodos] = useState<TodosBundle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [signAck, setSignAck] = useState(false);

  const [title, setTitle] = useState("");
  const [product, setProduct] = useState<IssueProduct>("echo");
  const [category, setCategory] = useState<IssueCategory>("bug");
  const [severity, setSeverity] = useState("medium");
  const [environment, setEnvironment] = useState("beta");
  const [summary, setSummary] = useState("");
  const [steps, setSteps] = useState("");
  const [expected, setExpected] = useState("");
  const [actual, setActual] = useState("");
  const [sentiment, setSentiment] = useState("");
  const [feedbackNote, setFeedbackNote] = useState("");
  const [platform, setPlatform] = useState("");
  const [os, setOs] = useState("");
  const [appVersion, setAppVersion] = useState("");
  const [routeOrScreen, setRouteOrScreen] = useState("");
  const [files, setFiles] = useState<FileList | null>(null);
  const [reportDone, setReportDone] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    const [aRes, iRes, tRes] = await Promise.all([
      fetch("/api/beta/agreement"),
      fetch("/api/beta/issues"),
      fetch("/api/beta/todos"),
    ]);
    const aData = await aRes.json().catch(() => ({}));
    const iData = await iRes.json().catch(() => ({}));
    const tData = await tRes.json().catch(() => ({}));
    if (!aRes.ok) {
      setError(aData.error || "Could not load agreement status");
    } else {
      setAgreement(aData.agreement ?? null);
    }
    if (!iRes.ok) {
      setError((prev) => prev || iData.error || "Could not load submissions");
    } else {
      setIssues(iData.issues ?? []);
    }
    if (!tRes.ok) {
      setError((prev) => prev || tData.error || "Could not load to-dos");
    } else {
      setTesterTodos(tData.tester ?? null);
      setLeadTodos(tData.lead ?? null);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const canSubmit = useMemo(
    () => title.trim().length >= 3 && steps.trim().length >= 3,
    [title, steps],
  );
  const submitBlockedReason = !title.trim()
    ? "Add a title (at least 3 characters)."
    : title.trim().length < 3
      ? "Title needs at least 3 characters."
      : steps.trim().length < 3
        ? "Add steps to reproduce (at least 3 characters)."
        : null;

  const urgentCount = useMemo(() => {
    const list = testerTodos?.todos ?? [];
    return list.filter((t) => t.urgent && t.status !== "done" && t.status !== "skipped")
      .length;
  }, [testerTodos]);

  function applyChip(chip: (typeof BETA_REPORT_QUICK_CHIPS)[number]) {
    setProduct(chip.product);
    setCategory(chip.category);
    setTitle(chip.title);
    if (steps.trim().length < 3) {
      setSteps(
        `1. Open ${ISSUE_PRODUCT_LABELS[chip.product]}\n2. Try the action that failed\n3. Note what you saw`,
      );
    }
    setReportDone(false);
    setTab("report");
  }

  async function toggleTodo(role: "tester" | "lead", todo: TodoRow) {
    if (todo.ephemeral || busy) return;
    const next = todo.status === "done" ? "todo" : "done";
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/beta/todos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          templateKey: todo.template_key,
          status: next,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not update to-do");
        return;
      }
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function signAgreement() {
    if (!signAck || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/beta/agreement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accepted: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not record signature");
        return;
      }
      setAgreement(data.agreement ?? null);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function submitReport(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!canSubmit) {
      setError(submitBlockedReason || "Fill title and steps before submitting.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/beta/issues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          product,
          category,
          severity,
          environment,
          summary,
          stepsToReproduce: steps.trim(),
          expected,
          actual,
          sentiment: sentiment || undefined,
          feedbackNote: feedbackNote || undefined,
          platform: platform || undefined,
          os: os || undefined,
          appVersion: appVersion || undefined,
          routeOrScreen: routeOrScreen || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          typeof data.error === "string" && data.error
            ? data.error
            : `Could not submit report (${res.status}). Try again.`,
        );
        return;
      }
      const issueId = data.issue?.id as string | undefined;
      if (!issueId) {
        setError("Report may have saved, but no issue id was returned. Check My submissions.");
        await load();
        setTab("submissions");
        return;
      }
      if (files?.length) {
        for (const file of Array.from(files).slice(0, 10)) {
          const form = new FormData();
          form.append("file", file);
          const up = await fetch(`/api/beta/issues/${issueId}/attachments`, {
            method: "POST",
            body: form,
          });
          if (!up.ok) {
            const upData = await up.json().catch(() => ({}));
            setError(
              upData.error ||
                "Report saved, but one or more attachments failed to upload",
            );
          }
        }
      }
      // Optimistic: show the new row immediately even if reload is slow.
      if (data.issue) {
        setIssues((prev) => {
          if (prev.some((i) => i.id === issueId)) return prev;
          return [
            {
              id: issueId,
              title: data.issue.title ?? title.trim(),
              status: data.issue.status ?? "open",
              severity: data.issue.severity ?? severity,
              product: data.issue.product ?? product,
              category: data.issue.category ?? category,
              created_at: data.issue.created_at ?? new Date().toISOString(),
              summary: data.issue.summary ?? (summary || null),
              attachment_count: files?.length ?? 0,
            },
            ...prev,
          ];
        });
      }
      setReportDone(true);
      setTitle("");
      setSummary("");
      setSteps("");
      setExpected("");
      setActual("");
      setFeedbackNote("");
      setSentiment("");
      setPlatform("");
      setOs("");
      setAppVersion("");
      setRouteOrScreen("");
      setFiles(null);
      await load();
      setTab("submissions");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Network error. Could not submit report.",
      );
    } finally {
      setBusy(false);
    }
  }

  const agreementSigned =
    agreement?.status === "signed" || Boolean(agreement?.signed_at);

  function renderTodoList(role: "tester" | "lead", bundle: TodosBundle | null) {
    if (!bundle) {
      return <p className="esi-echo-card__body">Loading checklist…</p>;
    }
    return (
      <>
        {bundle.testing_day_label || bundle.upcoming_meeting ? (
          <div className="esi-beta-hub__banner">
            {bundle.testing_day_label ? (
              <p>
                Next testing day: <strong>{bundle.testing_day_label}</strong>
                {bundle.days_until_testing != null
                  ? bundle.days_until_testing === 0
                    ? " · today"
                    : bundle.days_until_testing === 1
                      ? " · tomorrow"
                      : ` · in ${bundle.days_until_testing} days`
                  : null}
              </p>
            ) : null}
            {bundle.upcoming_meeting ? (
              <p>
                Upcoming meeting:{" "}
                <strong>
                  {new Date(bundle.upcoming_meeting.starts_at).toLocaleString()} (
                  {bundle.upcoming_meeting.booking_kind})
                </strong>
              </p>
            ) : null}
            <p className="esi-beta-hub__hint">
              <button
                type="button"
                className="esi-beta-hub__text-link"
                onClick={() => setTab("hours")}
              >
                Choose or change testing times
              </button>
            </p>
            {bundle.db_status === "missing" ? (
              <p className="esi-beta-hub__hint">
                Checklist is preview-only until the todos migration is applied.
              </p>
            ) : null}
          </div>
        ) : (
          <div className="esi-beta-hub__banner">
            <p className="esi-beta-hub__hint">
              <button
                type="button"
                className="esi-beta-hub__text-link"
                onClick={() => setTab("hours")}
              >
                Choose your testing times
              </button>{" "}
              so we know when to prompt you.
            </p>
          </div>
        )}
        <ul className="esi-beta-hub__todos">
          {bundle.todos.map((todo) => (
            <li
              key={todo.id}
              className={`esi-beta-hub__todo${todo.urgent ? " is-urgent" : ""}${
                todo.status === "done" ? " is-done" : ""
              }`}
            >
              <label className="esi-beta-hub__check">
                <input
                  type="checkbox"
                  checked={todo.status === "done"}
                  disabled={Boolean(todo.ephemeral) || busy}
                  onChange={() => void toggleTodo(role, todo)}
                />
                <span>
                  <span className="esi-beta-hub__list-title">
                    {todo.title}
                    {todo.urgent && todo.status !== "done" ? (
                      <span className="esi-beta-hub__urgent-pill">Soon</span>
                    ) : null}
                  </span>
                  {todo.description ? (
                    <span className="esi-beta-hub__list-body">{todo.description}</span>
                  ) : null}
                </span>
              </label>
            </li>
          ))}
        </ul>
      </>
    );
  }

  const tabs: [Tab, string][] = [
    ["todos", urgentCount ? `To-dos (${urgentCount})` : "To-dos"],
    ["hours", "Test hours"],
    ["agreement", "Agreement"],
    ["report", "Report"],
    ["submissions", "My submissions"],
  ];
  if (showLead) tabs.push(["lead", "Lead checklist"]);

  return (
    <div className="esi-echo-page esi-beta-hub mx-auto max-w-3xl py-6">
      <section className="esi-echo-card" aria-label="Beta hub">
        <div className="esi-echo-card__head">
          <p className="esi-echo-card__eyebrow">Beta</p>
          <h2 className="esi-echo-card__title">
            {showLead && !isStaff ? "Lead home" : "Tester home"}
          </h2>
        </div>
        <p className="esi-echo-card__body">
          Checklist for testing day, choose your testing times, agreement, structured reports
          with media, and your submissions.
        </p>

        <div className="esi-beta-hub__tabs" role="tablist" aria-label="Beta sections">
          {tabs.map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={`esi-beta-hub__tab${tab === id ? " is-active" : ""}`}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        {error ? <p className="esi-beta-hub__error">{error}</p> : null}

        {tab === "todos" ? (
          <div className="esi-beta-hub__panel">{renderTodoList("tester", testerTodos)}</div>
        ) : null}

        {tab === "hours" ? (
          <div className="esi-beta-hub__panel">
            <TestHoursEditor
              variant="hub"
              onSaved={() => {
                void load();
              }}
            />
          </div>
        ) : null}

        {tab === "lead" && showLead ? (
          <div className="esi-beta-hub__panel">
            <p className="esi-echo-card__body">
              Lead-oriented checklist: cohort check-ins, reviewing submissions, and running
              sessions.
            </p>
            {renderTodoList("lead", leadTodos)}
          </div>
        ) : null}

        {tab === "agreement" ? (
          <div className="esi-beta-hub__panel">
            <p className="esi-beta-hub__status">
              Status:{" "}
              <strong>
                {agreementSigned
                  ? "Signed"
                  : agreement?.status === "pending" ||
                      agreement?.status === "accepted_unsigned" ||
                      agreement?.status === "not_started"
                    ? "Pending"
                    : agreement?.db_status === "missing"
                      ? "Unavailable"
                      : "Pending"}
              </strong>
              {agreementSigned && agreement?.signed_at
                ? ` · ${new Date(agreement.signed_at).toLocaleString()}`
                : null}
            </p>
            <p className="esi-echo-card__body">{BETA_AGREEMENT.summary}</p>
            <p className="esi-echo-card__body">
              Version {agreement?.current_version ?? BETA_AGREEMENT.version}.{" "}
              <a href={BETA_AGREEMENT.href} target="_blank" rel="noreferrer">
                Read full agreement
              </a>
            </p>
            {agreementSigned ? (
              <p className="esi-beta-hub__ok">You&apos;re signed. Thanks for testing with us.</p>
            ) : (
              <>
                <label className="esi-beta-hub__check">
                  <input
                    type="checkbox"
                    checked={signAck}
                    onChange={(e) => setSignAck(e.target.checked)}
                  />
                  I have read and agree to the Beta Program Agreement, Terms, and Privacy
                  Policy.
                </label>
                <div className="esi-echo-card__actions">
                  <button
                    type="button"
                    className="esi-echo-card__link-btn"
                    disabled={!signAck || busy}
                    onClick={() => void signAgreement()}
                  >
                    {busy ? "Signing…" : "Sign agreement"}
                  </button>
                </div>
              </>
            )}
          </div>
        ) : null}

        {tab === "report" ? (
          <div className="esi-beta-hub__panel">
            {reportDone ? (
              <p className="esi-beta-hub__ok">
                Report submitted. Admins review it at{" "}
                <a href="/admin/beta">Admin → Beta hub → Submissions</a> (
                <code>/admin/beta</code>).
              </p>
            ) : null}
            <div className="esi-beta-hub__chips" aria-label="Quick report starters">
              {BETA_REPORT_QUICK_CHIPS.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  className="esi-beta-hub__chip"
                  onClick={() => applyChip(chip)}
                >
                  {chip.label}
                </button>
              ))}
            </div>
            <form className="esi-beta-hub__form" onSubmit={(e) => void submitReport(e)}>
              <label>
                Title
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  minLength={3}
                  placeholder="Short description of what went wrong"
                />
              </label>
              <div className="esi-beta-hub__row">
                <label>
                  Product area
                  <select
                    value={product}
                    onChange={(e) => setProduct(e.target.value as IssueProduct)}
                  >
                    {ISSUE_PRODUCTS.map((p) => (
                      <option key={p} value={p}>
                        {ISSUE_PRODUCT_LABELS[p]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Issue type
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as IssueCategory)}
                  >
                    {ISSUE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {ISSUE_CATEGORY_LABELS[c]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="esi-beta-hub__row">
                <label>
                  Severity
                  <select value={severity} onChange={(e) => setSeverity(e.target.value)}>
                    {ISSUE_SEVERITIES.map((s) => (
                      <option key={s} value={s}>
                        {ISSUE_SEVERITY_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Environment
                  <select
                    value={environment}
                    onChange={(e) => setEnvironment(e.target.value)}
                  >
                    {ISSUE_ENVIRONMENTS.map((env) => (
                      <option key={env} value={env}>
                        {env}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label>
                Summary
                <textarea
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  rows={3}
                  placeholder="What happened?"
                />
              </label>
              <label>
                Steps to reproduce
                <textarea
                  value={steps}
                  onChange={(e) => setSteps(e.target.value)}
                  rows={3}
                  required
                  minLength={3}
                  placeholder="1. … 2. … 3. …"
                />
              </label>
              <div className="esi-beta-hub__row">
                <label>
                  Expected
                  <textarea
                    value={expected}
                    onChange={(e) => setExpected(e.target.value)}
                    rows={2}
                  />
                </label>
                <label>
                  Actual
                  <textarea
                    value={actual}
                    onChange={(e) => setActual(e.target.value)}
                    rows={2}
                  />
                </label>
              </div>
              <div className="esi-beta-hub__row">
                <label>
                  Platform (Echo / Rhino / desktop)
                  <input
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value)}
                    placeholder="e.g. Echo desktop, Rhino 8, web"
                  />
                </label>
                <label>
                  OS
                  <input
                    value={os}
                    onChange={(e) => setOs(e.target.value)}
                    placeholder="e.g. Windows 11"
                  />
                </label>
              </div>
              <div className="esi-beta-hub__row">
                <label>
                  App / plugin version
                  <input
                    value={appVersion}
                    onChange={(e) => setAppVersion(e.target.value)}
                    placeholder="Optional"
                  />
                </label>
                <label>
                  Route / screen
                  <input
                    value={routeOrScreen}
                    onChange={(e) => setRouteOrScreen(e.target.value)}
                    placeholder="e.g. /echo, Vault list"
                  />
                </label>
              </div>
              <div className="esi-beta-hub__row">
                <label>
                  Love / hate
                  <select value={sentiment} onChange={(e) => setSentiment(e.target.value)}>
                    <option value="">Optional</option>
                    <option value="love">Love</option>
                    <option value="hate">Hate</option>
                    <option value="mixed">Mixed</option>
                    <option value="neutral">Neutral</option>
                  </select>
                </label>
                <label>
                  Feedback note
                  <input
                    value={feedbackNote}
                    onChange={(e) => setFeedbackNote(e.target.value)}
                    placeholder="What should we keep or change?"
                  />
                </label>
              </div>
              <label>
                Pictures / videos / files
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime,application/pdf"
                  multiple
                  onChange={(e) => setFiles(e.target.files)}
                />
              </label>
              <p className="esi-beta-hub__hint">
                Images ≤ 8 MB, videos ≤ 100 MB (Instagram limits), PDF ≤ 12 MB. Up to 10 files.
              </p>
              {submitBlockedReason ? (
                <p className="esi-beta-hub__hint" role="status">
                  {submitBlockedReason}
                </p>
              ) : (
                <p className="esi-beta-hub__hint">Ready to submit.</p>
              )}
              <div className="esi-beta-hub__submit-row">
                {error ? (
                  <p className="esi-beta-hub__submit-error" role="alert">
                    {error}
                  </p>
                ) : null}
                <button
                  type="submit"
                  className="esi-beta-hub__submit"
                  disabled={busy}
                  aria-disabled={!canSubmit || busy}
                  aria-busy={busy}
                  title={submitBlockedReason ?? "Submit report"}
                >
                  {busy ? "Submitting…" : "Submit report"}
                </button>
              </div>
            </form>
          </div>
        ) : null}

        {tab === "submissions" ? (
          <div className="esi-beta-hub__panel">
            {issues.length === 0 ? (
              <p className="esi-echo-card__body">No submissions yet.</p>
            ) : (
              <ul className="esi-beta-hub__list">
                {issues.map((issue) => (
                  <li key={issue.id}>
                    <div className="esi-beta-hub__list-title">{issue.title}</div>
                    <div className="esi-beta-hub__list-meta">
                      {ISSUE_STATUS_LABELS[issue.status as keyof typeof ISSUE_STATUS_LABELS] ??
                        issue.status}{" "}
                      ·{" "}
                      {ISSUE_SEVERITY_LABELS[
                        issue.severity as keyof typeof ISSUE_SEVERITY_LABELS
                      ] ?? issue.severity}{" "}
                      ·{" "}
                      {ISSUE_PRODUCT_LABELS[
                        issue.product as keyof typeof ISSUE_PRODUCT_LABELS
                      ] ?? issue.product}
                      {issue.category
                        ? ` · ${
                            ISSUE_CATEGORY_LABELS[
                              issue.category as keyof typeof ISSUE_CATEGORY_LABELS
                            ] ?? issue.category
                          }`
                        : ""}{" "}
                      · {new Date(issue.created_at).toLocaleString()}
                      {issue.attachment_count
                        ? ` · ${issue.attachment_count} file${
                            issue.attachment_count === 1 ? "" : "s"
                          }`
                        : ""}
                    </div>
                    {issue.summary ? (
                      <p className="esi-beta-hub__list-body">{issue.summary}</p>
                    ) : null}
                    {issue.status === "fixed" ? (
                      <p className="esi-beta-hub__ok">
                        Fixed
                        {issue.fix_version ? ` · ${issue.fix_version}` : ""}.{" "}
                        {issue.fix_summary || "Open the app to use the fix."}{" "}
                        <a href="/workspace">Open workspace</a>
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
            <div className="esi-echo-card__actions">
              <a href="/workspace" className="esi-echo-card__link">
                Open workspace
              </a>
              <a href="/beta-lounge" className="esi-echo-card__link">
                Open Lounge
              </a>
              <a href="/report/status" className="esi-echo-card__link">
                Issue Care portal
              </a>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
