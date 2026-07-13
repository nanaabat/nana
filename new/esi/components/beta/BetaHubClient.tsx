"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ISSUE_CATEGORIES,
  ISSUE_ENVIRONMENTS,
  ISSUE_PRODUCT_LABELS,
  ISSUE_PRODUCTS,
  ISSUE_SEVERITIES,
  ISSUE_SEVERITY_LABELS,
  ISSUE_STATUS_LABELS,
} from "@/lib/issues/types";
import { BETA_AGREEMENT } from "@/lib/legal/beta-program-agreements";

type Tab = "agreement" | "report" | "submissions";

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
  created_at: string;
  summary: string | null;
  attachment_count?: number;
};

export function BetaHubClient() {
  const [tab, setTab] = useState<Tab>("agreement");
  const [agreement, setAgreement] = useState<AgreementSnapshot | null>(null);
  const [issues, setIssues] = useState<IssueRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [signAck, setSignAck] = useState(false);

  const [title, setTitle] = useState("");
  const [product, setProduct] = useState("unknown");
  const [category, setCategory] = useState("bug");
  const [severity, setSeverity] = useState("medium");
  const [environment, setEnvironment] = useState("beta");
  const [summary, setSummary] = useState("");
  const [steps, setSteps] = useState("");
  const [expected, setExpected] = useState("");
  const [actual, setActual] = useState("");
  const [sentiment, setSentiment] = useState("");
  const [feedbackNote, setFeedbackNote] = useState("");
  const [files, setFiles] = useState<FileList | null>(null);
  const [reportDone, setReportDone] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    const [aRes, iRes] = await Promise.all([
      fetch("/api/beta/agreement"),
      fetch("/api/beta/issues"),
    ]);
    const aData = await aRes.json().catch(() => ({}));
    const iData = await iRes.json().catch(() => ({}));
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
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const canSubmit = useMemo(() => title.trim().length >= 3, [title]);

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
    } finally {
      setBusy(false);
    }
  }

  async function submitReport(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/beta/issues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          product,
          category,
          severity,
          environment,
          summary,
          stepsToReproduce: steps,
          expected,
          actual,
          sentiment: sentiment || undefined,
          feedbackNote: feedbackNote || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not submit report");
        return;
      }
      const issueId = data.issue?.id as string | undefined;
      if (issueId && files?.length) {
        for (const file of Array.from(files).slice(0, 8)) {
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
      setReportDone(true);
      setTitle("");
      setSummary("");
      setSteps("");
      setExpected("");
      setActual("");
      setFeedbackNote("");
      setSentiment("");
      setFiles(null);
      await load();
      setTab("submissions");
    } finally {
      setBusy(false);
    }
  }

  const agreementSigned =
    agreement?.status === "signed" || Boolean(agreement?.signed_at);

  return (
    <div className="esi-echo-page esi-beta-hub mx-auto max-w-3xl py-6">
      <section className="esi-echo-card" aria-label="Beta hub">
        <div className="esi-echo-card__head">
          <p className="esi-echo-card__eyebrow">Beta</p>
          <h2 className="esi-echo-card__title">Tester home</h2>
        </div>
        <p className="esi-echo-card__body">
          Sign the program agreement, report issues with media, and track what you&apos;ve sent.
          Admins see every submission.
        </p>

        <div className="esi-beta-hub__tabs" role="tablist" aria-label="Beta sections">
          {(
            [
              ["agreement", "Agreement"],
              ["report", "Report"],
              ["submissions", "My submissions"],
            ] as const
          ).map(([id, label]) => (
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
                  I have read and agree to the Beta Program Agreement, Terms, and Privacy Policy.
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
                Report submitted. Admins can see it in Beta / Issues.
              </p>
            ) : null}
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
                  Product
                  <select value={product} onChange={(e) => setProduct(e.target.value)}>
                    {ISSUE_PRODUCTS.map((p) => (
                      <option key={p} value={p}>
                        {ISSUE_PRODUCT_LABELS[p]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Category
                  <select value={category} onChange={(e) => setCategory(e.target.value)}>
                    {ISSUE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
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
                  <select value={environment} onChange={(e) => setEnvironment(e.target.value)}>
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
                Images ≤ 8 MB, videos ≤ 40 MB, PDF ≤ 12 MB. Up to 8 files.
              </p>
              <div className="esi-echo-card__actions">
                <button
                  type="submit"
                  className="esi-echo-card__link-btn"
                  disabled={!canSubmit || busy}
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
                      {ISSUE_SEVERITY_LABELS[issue.severity as keyof typeof ISSUE_SEVERITY_LABELS] ??
                        issue.severity}{" "}
                      ·{" "}
                      {ISSUE_PRODUCT_LABELS[issue.product as keyof typeof ISSUE_PRODUCT_LABELS] ??
                        issue.product}{" "}
                      · {new Date(issue.created_at).toLocaleString()}
                      {issue.attachment_count
                        ? ` · ${issue.attachment_count} file${issue.attachment_count === 1 ? "" : "s"}`
                        : ""}
                    </div>
                    {issue.summary ? (
                      <p className="esi-beta-hub__list-body">{issue.summary}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
            <div className="esi-echo-card__actions">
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
