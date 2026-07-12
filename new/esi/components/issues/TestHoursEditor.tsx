"use client";

import { useEffect, useState } from "react";
import {
  WEEKDAY_LABELS,
  buildTestWindowOptions,
  formatTestWindow,
  type TestWindow,
} from "@/lib/beta/join-beta-program";

function keyOf(w: TestWindow) {
  return `${w.weekday}-${w.hour}`;
}

export function TestHoursEditor() {
  const options = buildTestWindowOptions();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/beta/test-windows");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Sign in to change test hours");
        return;
      }
      const windows = (data.profile?.test_windows ?? []) as TestWindow[];
      setSelected(new Set(windows.map(keyOf)));
    })();
  }, []);

  function toggle(w: TestWindow) {
    setSaved(false);
    setSelected((prev) => {
      const next = new Set(prev);
      const k = keyOf(w);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  }

  async function save() {
    const testWindows: TestWindow[] = [...selected].map((k) => {
      const [weekday, hour] = k.split("-").map(Number);
      return { weekday, hour };
    });
    if (testWindows.length < 1) {
      setError("Pick at least one hour");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/beta/test-windows", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ testWindows }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not save");
        return;
      }
      setSaved(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="esi-report">
      <p className="esi-report__eyebrow">Esi · Test hours</p>
      <h1>Change your test hours</h1>
      <p className="esi-report__lede">
        Commit to at least one Mon–Fri hour (ET). Morning, during-window, and end-of-day prompts
        follow these hours.
      </p>
      <div className="esi-report__hours">
        {[1, 2, 3, 4, 5].map((day) => (
          <div key={day}>
            <h3>{WEEKDAY_LABELS[day]}</h3>
            <div className="esi-report__hour-grid">
              {options
                .filter((o) => o.weekday === day)
                .map((o) => {
                  const k = keyOf(o);
                  const on = selected.has(k);
                  return (
                    <button
                      key={k}
                      type="button"
                      className={on ? "is-on" : ""}
                      onClick={() => toggle(o)}
                    >
                      {formatTestWindow(o).replace(`${WEEKDAY_LABELS[day]} `, "")}
                    </button>
                  );
                })}
            </div>
          </div>
        ))}
      </div>
      {error ? <p className="esi-report__error">{error}</p> : null}
      {saved ? <p>Saved. Prompts will use your new hours.</p> : null}
      <button type="button" disabled={busy} onClick={() => void save()}>
        {busy ? "Saving…" : "Save test hours"}
      </button>
    </div>
  );
}
