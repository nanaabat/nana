"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { CHECKIN_RESPONSES, type CheckinResponse } from "@/lib/issues/types";

const LABELS: Record<CheckinResponse, string> = {
  all_good: "All good — nothing notable",
  did_not_test: "Didn't get to test",
  had_problems: "Hit problems — I'll report them",
  change_hours: "I want to change my test hours",
  pause: "Pause prompts for a week",
  need_call: "Need a quick call",
};

export function WeeklyCheckinForm() {
  const params = useSearchParams();
  const token = params.get("t") || "";
  const weekStart = params.get("week") || "";
  const [response, setResponse] = useState<CheckinResponse>("all_good");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/beta/test-windows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "checkin",
          token,
          weekStart,
          response,
          note,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not save check-in");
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
        <h1>Thanks</h1>
        <p>
          {response === "had_problems" ?
            <>
              Open the{" "}
              <a href={`/report?t=${encodeURIComponent(token)}&source=weekly_checkin`}>
                report form
              </a>{" "}
              next.
            </>
          : response === "change_hours" ?
            <>
              Sign in and update hours at{" "}
              <a href="/report/hours">/report/hours</a>.
            </>
          : "Check-in saved. We’ll keep caring for the program around your cadence."}
        </p>
      </div>
    );
  }

  return (
    <form className="esi-report" onSubmit={(e) => void submit(e)}>
      <p className="esi-report__eyebrow">Esi · Weekly check-in</p>
      <h1>How did your test week go?</h1>
      <p className="esi-report__lede">
        We didn’t see a report this week. Tell us if you’re good, blocked, or need a change.
      </p>
      <fieldset>
        {CHECKIN_RESPONSES.map((r) => (
          <label key={r} className="esi-report__check">
            <input
              type="radio"
              name="response"
              checked={response === r}
              onChange={() => setResponse(r)}
            />
            {LABELS[r]}
          </label>
        ))}
      </fieldset>
      <label>
        Optional note
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
      </label>
      {error ? <p className="esi-report__error">{error}</p> : null}
      <button type="submit" disabled={busy}>
        {busy ? "Saving…" : "Submit check-in"}
      </button>
    </form>
  );
}
