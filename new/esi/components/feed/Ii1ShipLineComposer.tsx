"use client";

import { useEffect, useState } from "react";
import {
  II1_LINE_MAX_CHARS,
  type Ii1LineExpiryMode,
  type Ii1LineVisibility,
} from "@/lib/ii1/shipped-lines";
import { parseLineWorkRef, workRefLabel } from "@/lib/ii1/line-work-ref";

type Props = {
  /** Prefill from Chronicle / vault "Ship a Line about this". */
  seedBody?: string;
  onShipped?: () => void;
  /** Compact Twitter/Threads-style box (default). Sheet kept for deep-link focus. */
  variant?: "inline" | "sheet";
  open?: boolean;
  onClose?: () => void;
  placeholder?: string;
};

function apiErrorMessage(data: unknown, fallback: string): string {
  if (!data || typeof data !== "object") return fallback;
  const row = data as { error?: unknown; message?: unknown };
  if (typeof row.error === "string" && row.error.trim()) return row.error;
  if (typeof row.message === "string" && row.message.trim()) return row.message;
  return fallback;
}

export function Ii1ShipLineComposer({
  seedBody,
  onShipped,
  variant = "inline",
  open = true,
  onClose,
  placeholder = "Ship a Line…",
}: Props) {
  const [body, setBody] = useState("");
  const [expiryMode, setExpiryMode] = useState<Ii1LineExpiryMode>("24h");
  const [visibility, setVisibility] = useState<Ii1LineVisibility>("public");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (variant === "sheet" && !open) return;
    if (seedBody?.trim()) {
      setBody(seedBody.slice(0, II1_LINE_MAX_CHARS));
    }
  }, [open, seedBody, variant]);

  if (variant === "sheet" && !open) return null;

  const workRef = parseLineWorkRef(body);
  const canShip = Boolean(body.trim()) && !busy;

  async function ship() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/ii1/lines", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body, expiryMode, visibility }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(apiErrorMessage(data, "Could not ship Line"));
      setBody("");
      setExpiryMode("24h");
      setVisibility("public");
      onShipped?.();
      onClose?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not ship Line");
    } finally {
      setBusy(false);
    }
  }

  const form = (
    <div className="ii1-line-compose">
      <label className="ii1-line-compose__field">
        <span className="sr-only">Line text</span>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value.slice(0, II1_LINE_MAX_CHARS))}
          maxLength={II1_LINE_MAX_CHARS}
          rows={variant === "inline" ? 3 : 4}
          placeholder={placeholder}
          aria-label="Line text"
          autoFocus={variant === "sheet"}
        />
      </label>
      {workRef ? (
        <p className="ii1-line-compose__work" role="status">
          {workRefLabel(workRef.kind)} · <a href={workRef.path}>{workRef.path}</a>
        </p>
      ) : null}
      <div className="ii1-line-compose__bar">
        <div className="ii1-line-compose__chips" role="group" aria-label="Line options">
          <button
            type="button"
            className={`ii1-line-compose__chip${expiryMode === "24h" ? " is-on" : ""}`}
            aria-pressed={expiryMode === "24h"}
            onClick={() => setExpiryMode("24h")}
          >
            24h
          </button>
          <button
            type="button"
            className={`ii1-line-compose__chip${expiryMode === "until_archived" ? " is-on" : ""}`}
            aria-pressed={expiryMode === "until_archived"}
            onClick={() => setExpiryMode("until_archived")}
          >
            Keep
          </button>
          <button
            type="button"
            className={`ii1-line-compose__chip${visibility === "public" ? " is-on" : ""}`}
            aria-pressed={visibility === "public"}
            onClick={() => setVisibility("public")}
          >
            Everyone
          </button>
          <button
            type="button"
            className={`ii1-line-compose__chip${visibility === "followers" ? " is-on" : ""}`}
            aria-pressed={visibility === "followers"}
            onClick={() => setVisibility("followers")}
          >
            Followers
          </button>
        </div>
        <div className="ii1-line-compose__actions">
          <span className="ii1-line-compose__count">
            {body.length}/{II1_LINE_MAX_CHARS}
          </span>
          <button
            type="button"
            className="ii1-line-compose__submit"
            disabled={!canShip}
            onClick={() => void ship()}
          >
            {busy ? "Shipping…" : "Ship"}
          </button>
        </div>
      </div>
      {error ? (
        <p className="ii1-line-compose__error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );

  if (variant === "inline") {
    return form;
  }

  return (
    <div className="ii1-ship-line" role="dialog" aria-modal="true" aria-label="Ship a Line">
      <button
        type="button"
        className="ii1-ship-line__backdrop"
        aria-label="Close"
        onClick={onClose}
      />
      <div className="ii1-ship-line__panel">
        <header className="ii1-ship-line__head">
          <h2>Ship a Line</h2>
          <button type="button" className="ii1-ship-line__close" onClick={onClose}>
            Close
          </button>
        </header>
        {form}
      </div>
    </div>
  );
}
