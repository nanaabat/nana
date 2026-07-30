"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ISSUE_CATEGORY_LABELS,
  ISSUE_PRODUCT_LABELS,
  ISSUE_SEVERITY_LABELS,
  ISSUE_STATUS_LABELS,
} from "@/lib/issues/types";

type IssueRow = {
  id: string;
  title: string;
  status: string;
  severity: string;
  product: string;
  category: string;
  environment: string;
  reporter_email: string;
  reporter_name: string | null;
  created_at: string;
  summary: string | null;
  steps_to_reproduce: string | null;
  expected: string | null;
  actual: string | null;
  feedback_note: string | null;
  sentiment: string | null;
  platform: string | null;
  os: string | null;
  app_version: string | null;
  route_or_screen: string | null;
  attachment_count?: number;
};

type Attachment = {
  id: string;
  original_filename: string | null;
  content_type: string;
  byte_size: number;
  view_url?: string | null;
};

type AgreementPerson = {
  id: string;
  email: string;
  name: string | null;
  status: string;
  created_at?: string;
  agreement_signed_at?: string | null;
  agreement_version?: string | null;
};

export function AdminBetaHub({ adminEmail }: { adminEmail: string }) {
  const [issues, setIssues] = useState<IssueRow[]>([]);
  const [pending, setPending] = useState<AgreementPerson[]>([]);
  const [signed, setSigned] = useState<AgreementPerson[]>([]);
  const [newIssueCount, setNewIssueCount] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selected, setSelected] = useState<IssueRow | null>(null);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [panel, setPanel] = useState<"issues" | "agreements">("issues");

  const load = useCallback(async () => {
    setError(null);
    const res = await fetch("/api/admin/beta");
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || "Could not load beta hub");
      return;
    }
    setIssues(data.issues ?? []);
    setPending(data.agreement?.pending ?? []);
    setSigned(data.agreement?.signed ?? []);
    setNewIssueCount(data.agreement?.new_issue_count ?? 0);
  }, []);

  const loadIssue = useCallback(async (id: string) => {
    const res = await fetch(`/api/admin/beta?id=${encodeURIComponent(id)}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || "Could not load issue");
      return;
    }
    setSelected(data.issue);
    setAttachments(data.attachments ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (selectedId) void loadIssue(selectedId);
  }, [selectedId, loadIssue]);

  return (
    <div className="esi-admin-beta">
      <p className="esi-admin-beta__lede">
        <strong>Tester submissions live on this page</strong> (Admin → Beta hub → Submissions
        tab). Path: <code>/admin/beta</code>. Signed in as {adminEmail}. New open hub reports:{" "}
        <strong>{newIssueCount}</strong>. Pending agreements: <strong>{pending.length}</strong>.
        Full Issue Care queue (all sources):{" "}
        <a href="/admin/issues">/admin/issues</a>.
      </p>

      <div className="esi-beta-hub__tabs" role="tablist" aria-label="Beta hub admin panels">
        <button
          type="button"
          className={`esi-beta-hub__tab${panel === "issues" ? " is-active" : ""}`}
          onClick={() => setPanel("issues")}
        >
          Submissions{newIssueCount ? ` (${newIssueCount} open)` : ""}
        </button>
        <button
          type="button"
          className={`esi-beta-hub__tab${panel === "agreements" ? " is-active" : ""}`}
          onClick={() => setPanel("agreements")}
        >
          Agreements
        </button>
      </div>

      {error ? <p className="esi-beta-hub__error">{error}</p> : null}

      {panel === "issues" ? (
        <div className="esi-admin-beta__grid">
          <div>
            <h3 className="esi-admin-beta__section-title">Beta hub submissions</h3>
            <p className="esi-echo-card__body">
              Reports from the tester Beta tab (<code>/beta-hub</code> → Report). Click a row for
              detail and attachments.
            </p>
            <ul className="esi-beta-hub__list">
              {issues.length === 0 ? (
                <li>
                  <p className="esi-echo-card__body">
                    No Beta hub submissions yet. When a tester submits a report, it appears here.
                  </p>
                </li>
              ) : (
                issues.map((issue) => (
                  <li key={issue.id}>
                    <button
                      type="button"
                      className={`esi-admin-beta__issue-btn${
                        selectedId === issue.id ? " is-active" : ""
                      }`}
                      onClick={() => setSelectedId(issue.id)}
                    >
                      <div className="esi-beta-hub__list-title">{issue.title}</div>
                      <div className="esi-beta-hub__list-meta">
                        {issue.reporter_email} ·{" "}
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
                          : ""}
                        {issue.attachment_count ? ` · ${issue.attachment_count} files` : ""}
                      </div>
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>

          <div className="esi-admin-beta__detail">
            {selected ? (
              <>
                <h3>{selected.title}</h3>
                <p className="esi-beta-hub__list-meta">
                  {selected.reporter_name || selected.reporter_email} ·{" "}
                  {ISSUE_PRODUCT_LABELS[selected.product as keyof typeof ISSUE_PRODUCT_LABELS] ??
                    selected.product}{" "}
                  ·{" "}
                  {ISSUE_CATEGORY_LABELS[
                    selected.category as keyof typeof ISSUE_CATEGORY_LABELS
                  ] ?? selected.category}{" "}
                  · {selected.environment} · {new Date(selected.created_at).toLocaleString()}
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
                {selected.platform || selected.os || selected.app_version || selected.route_or_screen ? (
                  <p>
                    <strong>Environment detail:</strong>{" "}
                    {[selected.platform, selected.os, selected.app_version, selected.route_or_screen]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                ) : null}
                {selected.sentiment || selected.feedback_note ? (
                  <p>
                    <strong>Feedback:</strong> {selected.sentiment || "—"}
                    {selected.feedback_note ? ` — ${selected.feedback_note}` : ""}
                  </p>
                ) : null}
                {attachments.length ? (
                  <ul className="esi-admin-beta__files">
                    {attachments.map((a) => (
                      <li key={a.id}>
                        {a.view_url ? (
                          <a href={a.view_url} target="_blank" rel="noreferrer">
                            {a.original_filename || a.content_type}
                          </a>
                        ) : (
                          a.original_filename || a.content_type
                        )}{" "}
                        <span className="esi-beta-hub__list-meta">
                          ({Math.round(a.byte_size / 1024)} KB)
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <p>
                  <a href={`/admin/issues`}>Open in Issue Care →</a>
                </p>
              </>
            ) : (
              <p className="esi-echo-card__body">Select a submission to inspect detail and media.</p>
            )}
          </div>
        </div>
      ) : (
        <div className="esi-admin-beta__agreements">
          <section>
            <h3>Pending ({pending.length})</h3>
            <ul className="esi-beta-hub__list">
              {pending.map((p) => (
                <li key={p.id}>
                  <div className="esi-beta-hub__list-title">{p.email}</div>
                  <div className="esi-beta-hub__list-meta">
                    {p.name || "—"} · {p.status}
                  </div>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h3>Signed ({signed.length})</h3>
            <ul className="esi-beta-hub__list">
              {signed.map((p) => (
                <li key={p.id}>
                  <div className="esi-beta-hub__list-title">{p.email}</div>
                  <div className="esi-beta-hub__list-meta">
                    {p.agreement_signed_at
                      ? new Date(p.agreement_signed_at).toLocaleString()
                      : "—"}{" "}
                    · {p.agreement_version || "—"}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
