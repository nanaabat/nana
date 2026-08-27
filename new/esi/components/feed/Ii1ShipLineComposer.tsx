"use client";

import { useEffect, useState } from "react";
import {
  II1_LINE_MAX_CHARS,
  type Ii1LineExpiryMode,
  type Ii1LineVisibility,
} from "@/lib/ii1/shipped-lines";
import { parseLineWorkRef, workRefLabel } from "@/lib/ii1/line-work-ref";

type Props = {
  open: boolean;
  onClose: () => void;
  onShipped?: () => void;
  /** Prefill from Chronicle / vault "Ship a Line about this". */
  seedBody?: string;
};

export function Ii1ShipLineComposer({ open, onClose, onShipped, seedBody }: Props) {
  const [body, setBody] = useState("");
  const [expiryMode, setExpiryMode] = useState<Ii1LineExpiryMode>("24h");
  const [visibility, setVisibility] = useState<Ii1LineVisibility>("public");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (seedBody?.trim()) {
      setBody(seedBody.slice(0, II1_LINE_MAX_CHARS));
    }
  }, [open, seedBody]);

  if (!open) return null;

  const workRef = parseLineWorkRef(body);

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
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) throw new Error(data.message || "Could not ship Line");
      setBody("");
      setExpiryMode("24h");
      setVisibility("public");
      onShipped?.();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not ship Line");
    } finally {
      setBusy(false);
    }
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
        <p className="ii1-ship-line__hint">
          Publish short text to the public Lines feed and your profile Lines tab. Not a private
          message. Tip: end with a Chronicle or vault link to talk about that work.
        </p>
        {workRef ? (
          <p className="ii1-ship-line__work" role="status">
            Linked {workRefLabel(workRef.kind)}:{" "}
            <a href={workRef.path}>{workRef.path}</a>
          </p>
        ) : null}
        <label className="ii1-ship-line__field">
          <span className="sr-only">Line text</span>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value.slice(0, II1_LINE_MAX_CHARS))}
            maxLength={II1_LINE_MAX_CHARS}
            rows={4}
            placeholder="Ship a Line..."
            aria-label="Line text"
            autoFocus
          />
          <span className="ii1-ship-line__count">
            {body.length}/{II1_LINE_MAX_CHARS}
          </span>
        </label>
        <fieldset className="ii1-ship-line__options">
          <legend>Expires</legend>
          <label>
            <input
              type="radio"
              name="line-expiry"
              checked={expiryMode === "24h"}
              onChange={() => setExpiryMode("24h")}
            />
            24 hours
          </label>
          <label>
            <input
              type="radio"
              name="line-expiry"
              checked={expiryMode === "until_archived"}
              onChange={() => setExpiryMode("until_archived")}
            />
            Until archived
          </label>
        </fieldset>
        <fieldset className="ii1-ship-line__options">
          <legend>Visible to</legend>
          <label>
            <input
              type="radio"
              name="line-vis"
              checked={visibility === "public"}
              onChange={() => setVisibility("public")}
            />
            Everyone
          </label>
          <label>
            <input
              type="radio"
              name="line-vis"
              checked={visibility === "followers"}
              onChange={() => setVisibility("followers")}
            />
            Followers
          </label>
        </fieldset>
        {error ? (
          <p className="ii1-ship-line__error" role="alert">
            {error}
          </p>
        ) : null}
        <button
          type="button"
          className="ii1-ship-line__submit"
          disabled={busy || !body.trim()}
          onClick={() => void ship()}
        >
          {busy ? "Shipping…" : "Ship Line"}
        </button>
      </div>
    </div>
  );
}
