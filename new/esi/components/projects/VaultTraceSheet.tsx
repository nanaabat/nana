"use client";

import Link from "next/link";
import { createPortal } from "react-dom";
import { VaultTraceIcon } from "@/components/vault/VaultTraceIcon";
import { traceMediaUrl, traceOverlayLayers } from "@/lib/projects/vault-trace";
import { useVaultDialog } from "./useVaultDialog";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";
import { vaultversePersonHref } from "@/lib/vaultverse/profile-href";
import type { VerseTraceTarget } from "./VerseVaultPost";
import { VaultTracePreview } from "./VaultTracePreview";

export type VaultTraceItem = {
  id: string;
  body: string;
  createdAt: string;
  handle?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
  overlay?: Record<string, unknown>;
};

type Props = {
  open: boolean;
  projectId: string;
  title: string;
  initialCount?: number;
  /** Still to draw on when user taps Draw. */
  drawTarget?: VerseTraceTarget | null;
  onClose: () => void;
  onDraw?: () => void;
  onTrace?: (target: VerseTraceTarget) => void;
  onCountChange?: (count: number) => void;
};

/**
 * Trace comments sheet (II.I comments pattern): list + composer + Draw on still.
 */
export function VaultTraceSheet({
  open,
  projectId,
  title,
  initialCount = 0,
  onClose,
  onDraw,
  onTrace,
  onCountChange,
}: Props) {
  const titleId = useId();
  const [traces, setTraces] = useState<VaultTraceItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState<VaultTraceItem | null>(null);
  const initialCountRef = useRef(initialCount);
  initialCountRef.current = initialCount;
  const countCallback = useRef(onCountChange);
  countCallback.current = onCountChange;
  const dialogRef = useVaultDialog(open, onClose, busy);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/trace`, {
        cache: "no-store",
        credentials: "include",
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || "Could not load Traces");
        return;
      }
      const data = (await res.json()) as { traces?: VaultTraceItem[]; trace_count?: number };
      const list = data.traces ?? [];
      setTraces(list);
      const count =
        typeof data.trace_count === "number"
          ? data.trace_count
          : Math.max(list.length, initialCountRef.current);
      countCallback.current?.(count);
    } catch {
      setError("Could not load Traces");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    if (!open) return;
    setNote("");
    setReply(null);
    setTraces([]);
    void load();
  }, [open, load]);

  const submitText = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = note.trim();
    if (!body || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/trace`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body, overlay: reply ? { parent_trace_id: reply.id } : undefined }),
      });
      if (res.status === 401) {
        setError("Sign in to leave a Trace.");
        return;
      }
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || "Could not post Trace");
        return;
      }
      const posted = (await res.json().catch(() => ({}))) as {
        trace?: VaultTraceItem;
        trace_count?: number;
      };
      setNote("");
      setReply(null);
      if (posted.trace) {
        setTraces((prev) => [posted.trace as VaultTraceItem, ...prev.filter((t) => t.id !== posted.trace?.id)]);
      }
      if (typeof posted.trace_count === "number") {
        countCallback.current?.(posted.trace_count);
      }
      await load();
    } catch {
      setError("Could not post Trace");
    } finally {
      setBusy(false);
    }
  };

  if (!open) return null;

  return createPortal(
    <div ref={dialogRef} className="esi-vault-trace-sheet" role="presentation">
      <button
        type="button"
        className="esi-vault-trace-sheet__backdrop"
        aria-label="Close Traces"
        onClick={onClose}
        disabled={busy}
      />
      <div
        className="esi-vault-trace-sheet__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="esi-vault-trace-sheet__head">
          <div className="esi-vault-trace-sheet__grab" aria-hidden />
          <h2 id={titleId} className="esi-vault-trace-sheet__title">
            Traces
          </h2>
          <p className="esi-vault-trace-sheet__vault">{title}</p>
          <button type="button" className="esi-vault-trace-sheet__close" aria-label="Close" onClick={onClose} disabled={busy}>
            ×
          </button>
        </header>

        <div className="esi-vault-trace-sheet__list">
          {loading && traces.length === 0 ? (
            <p className="esi-vault-trace-sheet__empty">Loading Traces…</p>
          ) : null}
          {!loading && traces.length === 0 ? (
            <p className="esi-vault-trace-sheet__empty">No Traces yet. Draw on a still or leave a note.</p>
          ) : null}
          {error ? <p className="esi-vault-trace-sheet__error">{error}</p> : null}
          {traces.map((t) => {
            const av = sanitizeAvatarUrl(t.avatarUrl);
            const name = t.displayName || t.handle || "Someone";
            return (
              <article key={t.id} className="esi-vault-trace-sheet__item">
                <Link
                  href={
                    t.handle
                      ? vaultversePersonHref(
                          t.handle,
                          typeof window !== "undefined" ? window.location.hostname : null,
                        )
                      : "#"
                  }
                  className="esi-vault-trace-sheet__av"
                  tabIndex={-1}
                >
                  {av ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={av} alt="" />
                  ) : (
                    <span aria-hidden>{(name[0] || "?").toUpperCase()}</span>
                  )}
                </Link>
                <div className="esi-vault-trace-sheet__body">
                  <p className="esi-vault-trace-sheet__text">
                    {t.handle ? (
                      <Link
                        href={vaultversePersonHref(
                          t.handle,
                          typeof window !== "undefined" ? window.location.hostname : null,
                        )}
                        className="esi-vault-trace-sheet__handle"
                      >
                        {name}
                      </Link>
                    ) : (
                      <strong>{name}</strong>
                    )}{" "}
                    {t.body}
                  </p>
                  {typeof t.overlay?.parent_trace_id === "string" ? <p className="esi-trace-reply-context">Reply to a Trace</p> : null}
                  <VaultTracePreview overlay={t.overlay} />
                  <div className="esi-trace-item-actions">
                    <time dateTime={t.createdAt}>{new Date(t.createdAt).toLocaleDateString()}</time>
                    <button type="button" onClick={() => { setReply(t); inputRef.current?.focus(); }}><VaultTraceIcon size={16} /> Reply</button>
                    {onTrace && traceMediaUrl(t.overlay?.still_url) ? <button type="button" onClick={() => onTrace({
                      projectId, title, mediaUrl: traceMediaUrl(t.overlay?.still_url)!,
                      mediaMediaKind: t.overlay?.media_kind === "video" ? "video" : "image",
                      mediaKind: t.overlay?.kind === "seal" ? "seal" : t.overlay?.kind === "face" ? "face" : "moment",
                      recordId: typeof t.overlay?.record_id === "string" ? t.overlay.record_id : null,
                      stateId: typeof t.overlay?.state_id === "string" ? t.overlay.state_id : null,
                      label: typeof t.overlay?.label === "string" ? t.overlay.label : title,
                      parentTraceId: t.id, overlayLayers: traceOverlayLayers(t.overlay),
                    })}><VaultTraceIcon size={16} /> Trace on this</button> : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <form className="esi-vault-trace-sheet__composer" onSubmit={(e) => void submitText(e)}>
          {reply ? <div className="esi-trace-reply-context">Replying to {reply.displayName || reply.handle || "a Trace"}
            <button type="button" onClick={() => setReply(null)} aria-label="Cancel reply">×</button></div> : null}
          <div className="esi-vault-trace-sheet__composer-row">
            <input
              ref={inputRef}
              type="text"
              aria-label="Trace note"
              className="esi-vault-trace-sheet__input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={2000}
              placeholder="Add a Trace…"
              disabled={busy}
            />
            {onDraw ? (
              <button type="button" className="esi-vault-trace-sheet__draw" onClick={onDraw} disabled={busy}>
                <VaultTraceIcon size={18} /> Draw
              </button>
            ) : null}
            <button type="submit" className="esi-vault-trace-sheet__post" disabled={busy || !note.trim()}>
              Post
            </button>
          </div>
        </form>
      </div>
    </div>, document.body
  );
}

