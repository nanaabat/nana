"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { DOUD_MODEL_DISPLAY } from "@/lib/doud/model-display";

type Issue = {
  id: string;
  title: string;
  status: string;
  product: string;
  severity: string;
  created_at: string;
  fix_summary: string | null;
  fix_version: string | null;
  nothing_to_report: boolean;
};

type Hours = {
  et_date: string;
  minutes_tested: number;
  windows_scheduled: number;
  note: string | null;
};

export function TesterStatusPortal() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [identityLinked, setIdentityLinked] = useState(false);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [comments, setComments] = useState<
    { issue_id: string; body: string; created_at: string }[]
  >([]);
  const [hours, setHours] = useState<Hours[]>([]);
  const [minutes, setMinutes] = useState("60");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/issues/mine", { credentials: "include" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Sign in to see your reports");
        setEmail(null);
        return;
      }
      setEmail(data.email);
      setIdentityLinked(Boolean(data.identityLinked));
      setIssues(data.issues ?? []);
      setComments(data.comments ?? []);
      setHours(data.hours ?? []);
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function logHours() {
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch("/api/issues/mine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "log_hours",
          minutesTested: Number(minutes),
          note: note || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not log hours");
        return;
      }
      setNotice("Hours saved for today.");
      setNote("");
      await load();
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <p className="esi-report-lede">Loading your Issue Care status…</p>;
  }

  if (!email) {
    return (
      <div>
        <p className="esi-report-lede">{error || "Sign in to view your reports and log hours."}</p>
        <p>
          <Link href="/login?next=/report/status" className="esi-report-cta">
            Sign in
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div className="esi-report-status">
      <div>
        <p className="esi-report-lede" style={{ marginBottom: 8 }}>
          Signed in as <strong>{email}</strong>
          {" · "}
          {identityLinked ? "Tracking linked" : "Sign-in linked: product analytics will fill in as you use Esi"}
        </p>
        <div className="esi-report-status__nav">
          <Link href="/report" className="esi-report-cta">
            File a report
          </Link>
          <Link href="/report/hours" className="esi-report-cta">
            Edit test hours
          </Link>
          <Link href="/report/checkin" className="esi-report-cta">
            Weekly check-in
          </Link>
        </div>
      </div>

      {!identityLinked ? (
        <div className="esi-report-status__notice">
          You’re signed in. Keep using {DOUD_MODEL_DISPLAY.echo}, {DOUD_MODEL_DISPLAY.inum},{" "}
          {DOUD_MODEL_DISPLAY.orwrd}, and {DOUD_MODEL_DISPLAY.mist} on the website and in Doud so the team can see what
          you love and whether memory is saving.
        </div>
      ) : null}

      <section>
        <h2 className="esi-report-status__h2">Your reports</h2>
        {!issues.length ? (
          <p className="esi-report-lede">No reports yet.</p>
        ) : (
          <ul className="esi-report-status__list">
            {issues.map((issue) => {
              const issueComments = comments.filter((c) => c.issue_id === issue.id);
              return (
                <li key={issue.id} className="esi-report-status__card">
                  <div className="esi-report-status__card-title">
                    {issue.nothing_to_report ? "Nothing to report" : issue.title}
                  </div>
                  <div className="esi-report-status__meta">
                    {issue.status} · {issue.product} · {issue.severity} ·{" "}
                    {new Date(issue.created_at).toLocaleDateString()}
                  </div>
                  {issue.fix_summary ? (
                    <p className="esi-report-status__body">
                      <strong>Fix:</strong> {issue.fix_summary}
                      {issue.fix_version ? ` (${issue.fix_version})` : ""}
                    </p>
                  ) : null}
                  {issueComments.map((c) => (
                    <p key={c.created_at + c.body.slice(0, 12)} className="esi-report-status__body">
                      <strong>Team:</strong> {c.body}
                    </p>
                  ))}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section>
        <h2 className="esi-report-status__h2">Hours tested today</h2>
        <p className="esi-report-lede" style={{ fontSize: 14 }}>
          Log how long you actually tested vs your scheduled windows.
        </p>
        <div className="esi-report-status__hours-form">
          <label className="esi-report-status__field">
            Minutes
            <input
              type="number"
              min={0}
              max={1440}
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
              style={{ width: 100 }}
            />
          </label>
          <label className="esi-report-status__field esi-report-status__field--grow">
            Note (optional)
            <input value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          <button
            type="button"
            className="esi-report-cta"
            disabled={busy}
            onClick={() => void logHours()}
          >
            Save
          </button>
        </div>
        {notice ? <p className="esi-report-lede">{notice}</p> : null}
        {error ? <p className="esi-report__error">{error}</p> : null}
        {hours.length ? (
          <ul className="esi-report-status__hours-log">
            {hours.slice(0, 7).map((h) => (
              <li key={h.et_date}>
                {h.et_date}: {h.minutes_tested}m tested
                {h.windows_scheduled ? ` · ${h.windows_scheduled} window(s) scheduled` : ""}
                {h.note ? `: ${h.note}` : ""}
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </div>
  );
}
