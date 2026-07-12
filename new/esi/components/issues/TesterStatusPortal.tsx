"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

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
    <div style={{ display: "grid", gap: "1.5rem", maxWidth: 720 }}>
      <div>
        <p className="esi-report-lede" style={{ marginBottom: 8 }}>
          Signed in as <strong>{email}</strong>
          {" · "}
          {identityLinked ? "Tracking linked" : "Sign-in linked — product analytics will fill in as you use Esi"}
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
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
        <div
          style={{
            padding: "12px 14px",
            border: "1px solid rgba(180,120,40,0.4)",
            borderRadius: 8,
            fontSize: 14,
          }}
        >
          You’re signed in. Keep using Echo / Inum / Orwrd / Mist and the website so the team can see what you love and whether memory is saving.
        </div>
      ) : null}

      <section>
        <h2 style={{ fontSize: "1.1rem", margin: "0 0 0.75rem" }}>Your reports</h2>
        {!issues.length ? (
          <p style={{ opacity: 0.75 }}>No reports yet.</p>
        ) : (
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 10 }}>
            {issues.map((issue) => {
              const issueComments = comments.filter((c) => c.issue_id === issue.id);
              return (
                <li
                  key={issue.id}
                  style={{
                    border: "1px solid rgba(128,128,128,0.25)",
                    borderRadius: 8,
                    padding: "12px 14px",
                  }}
                >
                  <div style={{ fontWeight: 600 }}>
                    {issue.nothing_to_report ? "Nothing to report" : issue.title}
                  </div>
                  <div style={{ fontSize: 12, opacity: 0.75, marginTop: 4 }}>
                    {issue.status} · {issue.product} · {issue.severity} ·{" "}
                    {new Date(issue.created_at).toLocaleDateString()}
                  </div>
                  {issue.fix_summary ? (
                    <p style={{ margin: "8px 0 0", fontSize: 14 }}>
                      <strong>Fix:</strong> {issue.fix_summary}
                      {issue.fix_version ? ` (${issue.fix_version})` : ""}
                    </p>
                  ) : null}
                  {issueComments.map((c) => (
                    <p key={c.created_at + c.body.slice(0, 12)} style={{ margin: "8px 0 0", fontSize: 13 }}>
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
        <h2 style={{ fontSize: "1.1rem", margin: "0 0 0.75rem" }}>Hours tested today</h2>
        <p style={{ fontSize: 14, opacity: 0.8, marginTop: 0 }}>
          Log how long you actually tested vs your scheduled windows.
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "end" }}>
          <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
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
          <label style={{ display: "grid", gap: 4, fontSize: 13, flex: 1, minWidth: 160 }}>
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
        {notice ? <p style={{ color: "inherit", opacity: 0.85 }}>{notice}</p> : null}
        {error ? <p className="esi-admin__error">{error}</p> : null}
        {hours.length ? (
          <ul style={{ marginTop: 12, paddingLeft: "1.1rem", fontSize: 13 }}>
            {hours.slice(0, 7).map((h) => (
              <li key={h.et_date}>
                {h.et_date}: {h.minutes_tested}m tested
                {h.windows_scheduled ? ` · ${h.windows_scheduled} window(s) scheduled` : ""}
                {h.note ? ` — ${h.note}` : ""}
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </div>
  );
}
