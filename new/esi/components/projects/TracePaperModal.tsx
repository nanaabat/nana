"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { VerseFeedCard, VerseTraceTarget } from "./VerseVaultPost";
import { VaultFaceMedia } from "./VaultFaceMedia";
import { VaultTraceIcon } from "@/components/vault/VaultTraceIcon";
import { useVaultDialog } from "./useVaultDialog";

type Props = { open: boolean; onClose: () => void; target: VerseTraceTarget | null; candidates?: VerseFeedCard[]; onPosted?: () => void };
type Point = { x: number; y: number };
type Stroke = { color: string; points: Point[] };

/** Normalized strokes survive resizing and color changes; ancestors remain separate layers. */
export function TracePaperModal({ open, onClose, target, candidates = [], onPosted }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const drawing = useRef(false);
  const [picked, setPicked] = useState<VerseTraceTarget | null>(target);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [ink, setInk] = useState("#ff5722");
  const [strokeCount, setStrokeCount] = useState(0);
  const dialogRef = useVaultDialog(open, onClose, busy);
  const redraw = useCallback(() => {
    const canvas = canvasRef.current, wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const { width, height } = wrap.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(2, width * 0.006);
    for (const stroke of strokes.current) {
      const first = stroke.points[0];
      if (!first) continue;
      ctx.strokeStyle = stroke.color; ctx.fillStyle = stroke.color;
      if (stroke.points.length === 1) {
        ctx.beginPath(); ctx.arc(first.x * width, first.y * height, ctx.lineWidth / 2, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.beginPath(); ctx.moveTo(first.x * width, first.y * height);
        for (const p of stroke.points.slice(1)) ctx.lineTo(p.x * width, p.y * height);
        ctx.stroke();
      }
    }
  }, []);
  useEffect(() => {
    if (!open) return;
    setPicked(target); setNote(""); setMsg(null);
    strokes.current = []; drawing.current = false; setStrokeCount(0);
  }, [open, target]);
  useEffect(() => {
    if (!open || !picked || !wrapRef.current) return;
    const observer = new ResizeObserver(redraw); observer.observe(wrapRef.current); redraw();
    return () => observer.disconnect();
  }, [open, picked, redraw]);
  const point = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) };
  };
  const endStroke = () => { drawing.current = false; };
  const submit = async () => {
    if (!picked || busy || !strokes.current.length || !canvasRef.current) return;
    setBusy(true); setMsg(null);
    try {
      const blob = await new Promise<Blob | null>(resolve => canvasRef.current!.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("Could not save the drawing. Please try again.");
      const form = new FormData();
      form.set("body", note.trim() || "Trace");
      form.set("overlay_meta", JSON.stringify({ kind: picked.mediaKind, record_id: picked.recordId, state_id: picked.stateId,
        label: picked.label, still_url: picked.mediaUrl, media_kind: picked.mediaMediaKind, parent_trace_id: picked.parentTraceId }));
      form.set("overlay", blob, "trace.png");
      const res = await fetch(`/api/projects/${picked.projectId}/trace`, { method: "POST", credentials: "include", body: form });
      if (res.status === 401) throw new Error("Sign in to leave a Trace.");
      if (!res.ok) { const data = await res.json().catch(() => ({})); throw new Error(data.error || "Could not post Trace. Your drawing is still here."); }
      onPosted?.(); onClose();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Could not post Trace. Your drawing is still here."); }
    finally { setBusy(false); }
  };
  if (!open) return null;
  const seen = new Set<string>();
  const pickList = candidates.flatMap(post => [post, ...(post.sides ?? [])].map(media => ({
    projectId: post.projectId, title: post.title, mediaKind: media.mediaKind, mediaUrl: media.mediaUrl,
    mediaMediaKind: media.mediaMediaKind, recordId: media.recordId, stateId: media.stateId, label: media.label,
  }))).filter(t => { const key = `${t.projectId}:${t.mediaUrl}`; if (!t.mediaUrl || seen.has(key)) return false; seen.add(key); return true; });
  return createPortal(
    <div className="esi-trace-paper" ref={dialogRef} role="dialog" aria-modal="true" aria-label="Create a Trace">
      <div className="esi-trace-paper__sheet">
        <header className="esi-trace-paper__head">
          <button type="button" className="esi-trace-paper__close" onClick={onClose} disabled={busy}>Close</button>
          <span className="esi-trace-paper__title"><VaultTraceIcon size={18} /> {picked?.parentTraceId ? "Trace on a Trace" : "Create a Trace"}</span>
          {picked ? <button type="button" className="esi-trace-paper__post" onClick={() => void submit()} disabled={busy || !strokeCount}>{busy ? "Posting…" : "Post Trace"}</button> : <span />}
        </header>
        {!picked ? <>
          <p className="esi-trace-paper__intro">Choose a vault picture, moment or seal to draw on.</p>
          <div className="esi-trace-paper__pick">
            {!pickList.length ? <p className="esi-trace-paper__empty">Public vault pictures will appear here when the feed loads.</p> :
              <ul className="esi-trace-paper__grid">{pickList.map(c => (
                <li key={`${c.projectId}:${c.mediaUrl}`}><button type="button" className="esi-trace-paper__pick-btn"
                  aria-label={`Trace ${c.label} in ${c.title}`} onClick={() => { setPicked(c); strokes.current = []; setStrokeCount(0); }}>
                  <VaultFaceMedia src={c.mediaUrl} kind={c.mediaMediaKind} className="esi-trace-paper__pick-media" />
                  <span className="esi-trace-paper__pick-label">{c.title}<small>{c.mediaKind === "face" ? "Main picture" : c.label}</small></span>
                </button></li>
              ))}</ul>}
          </div>
        </> : <>
          <p className="esi-trace-paper__intro">{picked.title} · {picked.label}</p>
          <div className="esi-trace-paper__stage" ref={wrapRef}>
            <VaultFaceMedia src={picked.mediaUrl} kind={picked.mediaMediaKind} className="esi-trace-paper__still" videoClassName="esi-trace-paper__still" />
            {(picked.overlayLayers ?? []).map(url => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={url} src={url} alt="" className="esi-trace-paper__ancestor" />
            ))}
            <canvas ref={canvasRef} className="esi-trace-paper__ink" aria-label="Draw your Trace on this picture" style={{ pointerEvents: busy ? "none" : undefined }}
              onPointerDown={e => { if (busy) return; e.currentTarget.setPointerCapture(e.pointerId); drawing.current = true;
                strokes.current.push({ color: ink, points: [point(e)] }); setStrokeCount(strokes.current.length); redraw(); }}
              onPointerMove={e => { if (!drawing.current || busy) return; strokes.current.at(-1)?.points.push(point(e)); redraw(); }}
              onPointerUp={endStroke} onPointerCancel={endStroke} onLostPointerCapture={endStroke} />
          </div>
          <div className="esi-trace-paper__tools">
            <label className="esi-trace-paper__swatch"><span className="sr-only">Ink color</span><input type="color" value={ink} onChange={e => setInk(e.target.value)} disabled={busy} /></label>
            <button type="button" onClick={() => { strokes.current.pop(); setStrokeCount(strokes.current.length); redraw(); }} disabled={busy || !strokeCount}>Undo</button>
            <button type="button" onClick={() => { strokes.current = []; setStrokeCount(0); redraw(); }} disabled={busy || !strokeCount}>Clear</button>
            <input type="text" aria-label="Trace note" className="esi-trace-paper__note" value={note} onChange={e => setNote(e.target.value)} maxLength={2000} placeholder="Add a note…" disabled={busy} />
          </div>
          {!strokeCount ? <p className="esi-trace-paper__intro">Draw with your finger, pen or mouse. Undo removes your last stroke.</p> : null}
          {msg ? <p className="esi-trace-paper__msg" role="alert">{msg}</p> : null}
        </>}
      </div>
    </div>, document.body,
  );
}
