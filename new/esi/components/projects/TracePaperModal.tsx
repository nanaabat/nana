"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { VerseFeedCard, VerseTraceTarget } from "./VerseVaultPost";
import { VaultFaceMedia } from "./VaultFaceMedia";

type Props = {
  open: boolean;
  onClose: () => void;
  /** Pre-selected Moment/Seal still (from feed Trace or New + pick). */
  target: VerseTraceTarget | null;
  /** Recent Verse stills when New opens without a target. */
  candidates?: VerseFeedCard[];
  onPosted?: () => void;
};

type StrokePoint = { x: number; y: number };

/**
 * Tracing paper: draw on a Moment/Seal still, post as Trace comment.
 * Not CAD Trace pad / Land. Overlay PNG lands on AWS.
 */
export function TracePaperModal({ open, onClose, target, candidates = [], onPosted }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const drawing = useRef(false);
  const last = useRef<StrokePoint | null>(null);
  const [picked, setPicked] = useState<VerseTraceTarget | null>(target);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [ink, setInk] = useState("#e11d48");

  useEffect(() => {
    if (!open) return;
    setPicked(target);
    setNote("");
    setMsg(null);
  }, [open, target]);

  const resizeCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const rect = wrap.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = ink;
    }
  }, [ink]);

  useEffect(() => {
    if (!open || !picked) return;
    const t = window.setTimeout(() => resizeCanvas(), 40);
    window.addEventListener("resize", resizeCanvas);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("resize", resizeCanvas);
    };
  }, [open, picked, resizeCanvas]);

  const pointerPos = (e: React.PointerEvent<HTMLCanvasElement>): StrokePoint => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    last.current = pointerPos(e);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current || !last.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const next = pointerPos(e);
    ctx.strokeStyle = ink;
    ctx.beginPath();
    ctx.moveTo(last.current.x, last.current.y);
    ctx.lineTo(next.x, next.y);
    ctx.stroke();
    last.current = next;
  };

  const onPointerUp = () => {
    drawing.current = false;
    last.current = null;
  };

  const clearInk = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const submit = async () => {
    if (!picked || busy) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    setBusy(true);
    setMsg(null);
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/png"),
      );
      if (!blob || blob.size < 40) {
        setMsg("Draw on the still before posting.");
        return;
      }
      const form = new FormData();
      form.set("body", note.trim() || "Trace");
      form.set(
        "overlay_meta",
        JSON.stringify({
          kind: picked.mediaKind,
          record_id: picked.recordId,
          state_id: picked.stateId,
          label: picked.label,
          still_url: picked.mediaUrl,
        }),
      );
      form.set("overlay", blob, "trace.png");
      const res = await fetch(`/api/projects/${picked.projectId}/trace`, {
        method: "POST",
        credentials: "include",
        body: form,
      });
      if (res.status === 401) {
        setMsg("Sign in to leave a Trace.");
        return;
      }
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setMsg(data.error || "Could not post Trace");
        return;
      }
      onPosted?.();
      onClose();
    } catch {
      setMsg("Could not post Trace");
    } finally {
      setBusy(false);
    }
  };

  if (!open) return null;

  const pickList = candidates.flatMap((post) => {
    const primary: VerseTraceTarget = {
      projectId: post.projectId,
      title: post.title,
      mediaKind: post.mediaKind,
      mediaUrl: post.mediaUrl,
      mediaMediaKind: post.mediaMediaKind,
      recordId: post.recordId,
      stateId: post.stateId,
      label: post.label,
    };
    const sides = (post.sides ?? []).map((s) => ({
      projectId: post.projectId,
      title: post.title,
      mediaKind: s.mediaKind,
      mediaUrl: s.mediaUrl,
      mediaMediaKind: s.mediaMediaKind,
      recordId: s.recordId,
      stateId: s.stateId,
      label: s.label,
    }));
    return [primary, ...sides].filter((t) => t.mediaKind === "seal" || t.mediaKind === "moment");
  });

  return (
    <div className="esi-trace-paper" role="dialog" aria-modal="true" aria-label="Tracing paper">
      <div className="esi-trace-paper__sheet">
        <header className="esi-trace-paper__head">
          <button type="button" className="esi-trace-paper__close" onClick={onClose} disabled={busy}>
            Close
          </button>
          <span className="esi-trace-paper__title">
            {picked ? `${picked.mediaKind === "seal" ? "Seal" : "Moment"} · ${picked.label}` : "Pick a still"}
          </span>
          {picked ? (
            <button
              type="button"
              className="esi-trace-paper__post"
              onClick={() => void submit()}
              disabled={busy}
            >
              {busy ? "…" : "Post"}
            </button>
          ) : (
            <span className="esi-trace-paper__spacer" />
          )}
        </header>

        {!picked ? (
          <div className="esi-trace-paper__pick">
            {pickList.length === 0 ? (
              <p className="esi-trace-paper__empty">Open Verse, then New to Trace a Moment or Seal.</p>
            ) : (
              <ul className="esi-trace-paper__grid">
                {pickList.slice(0, 24).map((c) => (
                  <li key={`${c.projectId}:${c.recordId || c.stateId || c.mediaUrl}`}>
                    <button
                      type="button"
                      className="esi-trace-paper__pick-btn"
                      onClick={() => setPicked(c)}
                    >
                      <VaultFaceMedia
                        src={c.mediaUrl}
                        kind={c.mediaMediaKind}
                        className="esi-trace-paper__pick-media"
                      />
                      <span className="esi-trace-paper__pick-label">
                        {c.mediaKind === "seal" ? "S" : "M"}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <>
            <div className="esi-trace-paper__stage" ref={wrapRef}>
              <VaultFaceMedia
                src={picked.mediaUrl}
                kind={picked.mediaMediaKind}
                className="esi-trace-paper__still"
                videoClassName="esi-trace-paper__still"
              />
              <canvas
                ref={canvasRef}
                className="esi-trace-paper__ink"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
              />
            </div>
            <div className="esi-trace-paper__tools">
              <label className="esi-trace-paper__swatch">
                <span className="sr-only">Ink</span>
                <input
                  type="color"
                  value={ink}
                  onChange={(e) => setInk(e.target.value)}
                  disabled={busy}
                />
              </label>
              <button type="button" onClick={clearInk} disabled={busy}>
                Clear
              </button>
              <input
                type="text"
                className="esi-trace-paper__note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={2000}
                placeholder="Note (optional)"
                disabled={busy}
              />
            </div>
            {msg ? <p className="esi-trace-paper__msg">{msg}</p> : null}
          </>
        )}
      </div>
    </div>
  );
}
