"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ISSUE_CATEGORIES,
  ISSUE_ENVIRONMENTS,
  ISSUE_PRODUCT_LABELS,
  ISSUE_PRODUCTS,
  ISSUE_SEVERITIES,
} from "@/lib/issues/types";

export function IssueReportForm() {
  const params = useSearchParams();
  const token = params.get("t") || "";
  const source = params.get("source") || "in_app";

  const [nothingToReport, setNothingToReport] = useState(false);
  const [title, setTitle] = useState("");
  const [product, setProduct] = useState("unknown");
  const [category, setCategory] = useState("bug");
  const [severity, setSeverity] = useState("medium");
  const [environment, setEnvironment] = useState("beta");
  const [summary, setSummary] = useState("");
  const [steps, setSteps] = useState("");
  const [expected, setExpected] = useState("");
  const [actual, setActual] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = useMemo(() => {
    if (nothingToReport) return true;
    return title.trim().length >= 3;
  }, [nothingToReport, title]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/issues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: token || undefined,
          source,
          nothingToReport,
          title,
          product,
          category,
          severity,
          environment,
          summary,
          stepsToReproduce: steps,
          expected,
          actual,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not submit");
        return;
      }
      setDone(true);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="esi-report">
        <h1>Thank you</h1>
        <p>
          {nothingToReport ?
            "Marked as nothing to report for this check-in."
          : "Your report is in Issue Care. We’ll follow up if we need more detail or when it’s fixed."}
        </p>
      </div>
    );
  }

  return (
    <form className="esi-report" onSubmit={(e) => void submit(e)}>
      <p className="esi-report__eyebrow">Esi · Beta Issue Care</p>
      <h1>Report what you found</h1>
      <p className="esi-report__lede">
        Industry-standard detail helps us prioritize — especially production and system/network
        issues.
      </p>

      <label className="esi-report__check">
        <input
          type="checkbox"
          checked={nothingToReport}
          onChange={(e) => setNothingToReport(e.target.checked)}
        />
        Nothing to report (today was clean)
      </label>

      {!nothingToReport ? (
        <>
          <label>
            What broke?
            <input value={title} onChange={(e) => setTitle(e.target.value)} required />
          </label>
          <label>
            Product area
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
          <label>
            Severity
            <select value={severity} onChange={(e) => setSeverity(e.target.value)}>
              {ISSUE_SEVERITIES.map((s) => (
                <option key={s} value={s}>
                  {s}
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
          <label>
            Summary
            <textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={3} />
          </label>
          <label>
            Steps to reproduce
            <textarea value={steps} onChange={(e) => setSteps(e.target.value)} rows={4} />
          </label>
          <label>
            Expected
            <textarea value={expected} onChange={(e) => setExpected(e.target.value)} rows={2} />
          </label>
          <label>
            Actual
            <textarea value={actual} onChange={(e) => setActual(e.target.value)} rows={2} />
          </label>
        </>
      ) : null}

      {error ? <p className="esi-report__error">{error}</p> : null}

      <button type="submit" disabled={!canSubmit || busy}>
        {busy ? "Sending…" : nothingToReport ? "Submit check-in" : "Submit report"}
      </button>
    </form>
  );
}
