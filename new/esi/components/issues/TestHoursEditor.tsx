"use client";

import { useEffect, useState } from "react";
import { TestHoursPicker } from "@/components/beta/TestHoursPicker";
import type { TestWindow } from "@/lib/beta/join-beta-program";

type Props = {
  /** `page` = standalone /report/hours chrome; `hub` = embed in Beta Hub */
  variant?: "page" | "hub";
  onSaved?: () => void;
};

export function TestHoursEditor({ variant = "page", onSaved }: Props) {
  const [selected, setSelected] = useState<TestWindow[]>([]);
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
      setSelected(windows);
    })();
  }, []);

  async function save() {
    if (selected.length < 1) {
      setError("Pick at least one hour");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/beta/test-windows", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ testWindows: selected }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not save");
        return;
      }
      setSaved(true);
      onSaved?.();
    } finally {
      setBusy(false);
    }
  }

  if (variant === "hub") {
    return (
      <div className="esi-beta-hub__hours">
        <p className="esi-echo-card__body">
          Choose at least one weekly testing hour (ET). Morning, during-window, and end-of-day
          prompts follow these times.
        </p>
        <TestHoursPicker
          value={selected}
          onChange={(next) => {
            setSaved(false);
            setSelected(next);
          }}
        />
        {error ? <p className="esi-beta-hub__error">{error}</p> : null}
        {saved ? (
          <p className="esi-beta-hub__ok">Saved. Prompts will use your new hours.</p>
        ) : null}
        <div className="esi-echo-card__actions">
          <button
            type="button"
            className="esi-echo-card__link-btn"
            disabled={busy || selected.length < 1}
            onClick={() => void save()}
          >
            {busy ? "Saving…" : "Save test hours"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="esi-report">
      <p className="esi-report__eyebrow">Esi · Test hours</p>
      <h1>Change your test hours</h1>
      <p className="esi-report__lede">
        Commit to at least one Monday–Sunday hour (ET). Morning, during-window, and end-of-day
        prompts follow these hours.
      </p>
      <TestHoursPicker
        value={selected}
        onChange={(next) => {
          setSaved(false);
          setSelected(next);
        }}
      />
      {error ? <p className="esi-report__error">{error}</p> : null}
      {saved ? <p>Saved. Prompts will use your new hours.</p> : null}
      <button type="button" disabled={busy} onClick={() => void save()}>
        {busy ? "Saving…" : "Save test hours"}
      </button>
    </div>
  );
}
