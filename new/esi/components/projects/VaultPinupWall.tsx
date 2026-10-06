"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DragEvent, PointerEvent } from "react";
import {
  CHRONICLE_MOMENT_DRAG_TYPE,
  chronicleMomentDragPayload,
  readChronicleMomentDrag,
} from "@/lib/projects/line";
import { pinupAgeCopy } from "@/lib/projects/pinup";
import {
  clampPinupWords,
  inviteeSeesPinupHistory,
  normalizePinupStrokes,
  parsePinupTrace,
  pinupHistory,
  pinupMarksForSheet,
  pinupPortions,
  pinupTraceBody,
  pinupTraceOverlay,
  type PinupPieceKind,
  type PinupPoint,
  type PinupTraceMark,
} from "@/lib/projects/pinup-wall";
import type { StudioCraft } from "@/lib/projects/studio-craft";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";

export type PinupWallBoard = {
  sheetKey: string;
  pinupId: string | null;
  craft: StudioCraft;
};

type Piece = {
  recordId: string;
  label: string;
  kind: PinupPieceKind;
  previewUrl: string | null;
};

type Draft = {
  portion: string;
  piece: Piece;
  strokes: PinupPoint[][];
  comment: string;
};

type Props = {
  projectId: string;
  boards: PinupWallBoard[];
  /** Invitees and owners both read. Viewers still trace. */
  role?: string | null;
};

function Ink({ strokes, className }: { strokes: PinupPoint[][]; className?: string }) {
  if (!strokes.length) return null;
  return (
    <svg className={className || "esi-pinup-ink"} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
      {strokes.map((stroke, i) => (
        <polyline
          key={i}
          points={stroke.map((p) => `${p.x * 100},${p.y * 100}`).join(" ")}
          fill="none"
          stroke="currentColor"
        />
      ))}
    </svg>
  );
}

function portionWord(id: string): string {
  const s = String(id || "");
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

function relPoint(el: HTMLElement, e: PointerEvent): PinupPoint {
  const r = el.getBoundingClientRect();
  const x = r.width > 0 ? (e.clientX - r.left) / r.width : 0;
  const y = r.height > 0 ? (e.clientY - r.top) / r.height : 0;
  return {
    x: Math.min(1, Math.max(0, x)),
    y: Math.min(1, Math.max(0, y)),
  };
}

export function VaultPinupWall({ projectId, boards, role = "viewer" }: Props) {
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [marks, setMarks] = useState<PinupTraceMark[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Draft | null>>({});
  const [over, setOver] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const drawRef = useRef<PinupPoint[] | null>(null);

  const loadMarks = useCallback(async () => {
    const res = await fetch(`/api/projects/${projectId}/trace?surface=pinup`, {
      cache: "no-store",
      credentials: "include",
    });
    if (!res.ok) return;
    const json = (await res.json().catch(() => ({}))) as {
      traces?: { id: string; createdAt?: string; body?: string; overlay?: Record<string, unknown> }[];
    };
    const next = (json.traces || [])
      .map((row) => parsePinupTrace(row))
      .filter((m): m is PinupTraceMark => Boolean(m));
    setMarks(pinupHistory(next));
  }, [projectId]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/chronicle`, {
          credentials: "include",
          cache: "no-store",
        });
        const json = (await res.json().catch(() => ({}))) as { frames?: PublicChronicleFrame[] };
        if (cancelled || !res.ok) return;
        const frames = Array.isArray(json.frames) ? json.frames : [];
        const seen = new Set<string>();
        const list: Piece[] = [];
        for (const frame of [...frames].reverse()) {
          const recordId = String(frame.stateId || "").trim();
          if (!recordId || seen.has(recordId)) continue;
          seen.add(recordId);
          list.push({
            recordId,
            label: clampPinupWords(frame.label) || (frame.isSealTip ? "Seal" : "Moment"),
            kind: frame.isSealTip ? "seal" : "moment",
            previewUrl: frame.previewUrl || null,
          });
          if (list.length >= 18) break;
        }
        setPieces(list);
      } catch {
        if (!cancelled) setPieces([]);
      }
    })();
    void loadMarks();
    return () => {
      cancelled = true;
    };
  }, [projectId, loadMarks]);

  const history = useMemo(() => (inviteeSeesPinupHistory(role) ? pinupHistory(marks) : []), [marks, role]);
  const moments = pieces.filter((p) => p.kind === "moment");
  const seals = pieces.filter((p) => p.kind === "seal");

  function pieceFromDrop(e: DragEvent): Piece | null {
    const drag = readChronicleMomentDrag(e.dataTransfer);
    if (!drag) return null;
    if (drag.projectId && drag.projectId !== projectId) {
      setError("This vault");
      return null;
    }
    const known = pieces.find((p) => p.recordId === drag.stateId);
    return {
      recordId: drag.stateId,
      label: clampPinupWords(drag.title) || known?.label || "Moment",
      kind: drag.kind || known?.kind || "moment",
      previewUrl: known?.previewUrl || null,
    };
  }

  function onDropPortion(sheetKey: string, portion: string, e: DragEvent) {
    e.preventDefault();
    setOver(null);
    const piece = pieceFromDrop(e);
    if (!piece) return;
    setDrafts((prev) => ({
      ...prev,
      [sheetKey]: { portion, piece, strokes: [], comment: "" },
    }));
  }

  function pushPoint(sheetKey: string, pt: PinupPoint, fresh: boolean) {
    setDrafts((prev) => {
      const draft = prev[sheetKey];
      if (!draft) return prev;
      const strokes = draft.strokes.map((s) => s.slice());
      if (fresh || strokes.length === 0) strokes.push([pt]);
      else strokes[strokes.length - 1] = [...strokes[strokes.length - 1], pt];
      return { ...prev, [sheetKey]: { ...draft, strokes } };
    });
  }

  async function save(sheetKey: string, pinupId: string | null) {
    const draft = drafts[sheetKey];
    if (!draft || busy) return;
    setBusy(true);
    setError(null);
    const comment = clampPinupWords(draft.comment);
    try {
      const res = await fetch(`/api/projects/${projectId}/trace`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          body: pinupTraceBody(comment),
          overlay: pinupTraceOverlay({
            pinupId,
            sheetKey,
            portion: draft.portion,
            pieceKind: draft.piece.kind,
            recordId: draft.piece.recordId,
            label: draft.piece.label,
            comment,
            strokes: normalizePinupStrokes(draft.strokes),
          }),
        }),
      });
      if (!res.ok) {
        setError("Try again");
        return;
      }
      setDrafts((prev) => ({ ...prev, [sheetKey]: null }));
      await loadMarks();
    } catch {
      setError("Try again");
    } finally {
      setBusy(false);
    }
  }

  function chipDrag(piece: Piece) {
    return (e: DragEvent) => {
      const payload = chronicleMomentDragPayload({
        projectId,
        stateId: piece.recordId,
        title: piece.label,
        kind: piece.kind,
      });
      e.dataTransfer.effectAllowed = "copy";
      e.dataTransfer.setData(CHRONICLE_MOMENT_DRAG_TYPE, payload);
      e.dataTransfer.setData("text/plain", payload);
    };
  }

  return (
    <div className="esi-pinup-trace">
      {error ? <p className="esi-vault-hub__warn">{error}</p> : null}

      <div className="esi-pinup-tray" aria-label="Moments and seals">
        <div className="esi-pinup-tray__lane">
          <p className="esi-vault-desk__kicker">Moments</p>
          <div className="esi-pinup-tray__row">
            {moments.map((piece) => (
              <button
                key={piece.recordId}
                type="button"
                className="esi-pinup-chip"
                draggable
                title={piece.label}
                onDragStart={chipDrag(piece)}
              >
                {piece.previewUrl ? <img src={piece.previewUrl} alt="" /> : <span className="esi-pinup-chip__mark" />}
                <span>{piece.label}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="esi-pinup-tray__lane">
          <p className="esi-vault-desk__kicker">Seals</p>
          <div className="esi-pinup-tray__row">
            {seals.map((piece) => (
              <button
                key={`seal-${piece.recordId}`}
                type="button"
                className="esi-pinup-chip esi-pinup-chip--seal"
                draggable
                title={piece.label}
                onDragStart={chipDrag(piece)}
              >
                {piece.previewUrl ? <img src={piece.previewUrl} alt="" /> : <span className="esi-pinup-chip__mark" />}
                <span>{piece.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {boards.map((board) => {
        const portions = pinupPortions(board.craft);
        const draft = drafts[board.sheetKey] || null;
        const sheetMarks = pinupMarksForSheet(marks, board.sheetKey);
        return (
          <div key={board.sheetKey} className="esi-pinup-portions" aria-label={board.sheetKey}>
            {board.sheetKey !== "wall" ? <p className="esi-vault-desk__kicker">{board.sheetKey}</p> : null}
            <div className="esi-pinup-portions__grid">
              {portions.map((portion) => {
                const live = draft?.portion === portion.id;
                const dropId = `${board.sheetKey}:${portion.id}`;
                return (
                  <div
                    key={portion.id}
                    className={`esi-pinup-portion${over === dropId ? " is-over" : ""}${live ? " is-live" : ""}`}
                    onDragOver={(e) => {
                      const types = Array.from(e.dataTransfer.types);
                      if (!types.includes(CHRONICLE_MOMENT_DRAG_TYPE) && !types.includes("text/plain")) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = "copy";
                      setOver(dropId);
                    }}
                    onDragLeave={() => setOver((cur) => (cur === dropId ? null : cur))}
                    onDrop={(e) => onDropPortion(board.sheetKey, portion.id, e)}
                    onPointerDown={(e) => {
                      if (!live) return;
                      const pt = relPoint(e.currentTarget, e);
                      drawRef.current = [pt];
                      e.currentTarget.setPointerCapture(e.pointerId);
                      pushPoint(board.sheetKey, pt, true);
                    }}
                    onPointerMove={(e) => {
                      if (!live || !drawRef.current) return;
                      pushPoint(board.sheetKey, relPoint(e.currentTarget, e), false);
                    }}
                    onPointerUp={() => {
                      drawRef.current = null;
                    }}
                  >
                    <span className="esi-pinup-portion__label">{portion.label}</span>
                    {live && draft ? (
                      <>
                        {draft.piece.previewUrl ? (
                          <img className="esi-pinup-portion__still" src={draft.piece.previewUrl} alt="" />
                        ) : null}
                        <Ink strokes={draft.strokes} />
                        <span className="esi-pinup-portion__piece">
                          {draft.piece.kind === "seal" ? "Seal" : "Moment"}
                        </span>
                      </>
                    ) : null}
                    {sheetMarks
                      .filter((m) => m.portion === portion.id)
                      .slice(-1)
                      .map((m) =>
                        live ? null : (
                          <span key={m.id} className="esi-pinup-portion__last">
                            <Ink strokes={m.strokes} />
                            <time dateTime={m.createdAt}>{pinupAgeCopy(m.createdAt)}</time>
                          </span>
                        ),
                      )}
                  </div>
                );
              })}
            </div>
            {draft ? (
              <form
                className="esi-pinup-comment"
                onSubmit={(e) => {
                  e.preventDefault();
                  void save(board.sheetKey, board.pinupId);
                }}
              >
                <input
                  className="esi-vault-hub__input esi-pinup-comment__input"
                  value={draft.comment}
                  aria-label="Comment"
                  maxLength={48}
                  onChange={(e) => {
                    const comment = clampPinupWords(e.target.value);
                    setDrafts((prev) => {
                      const cur = prev[board.sheetKey];
                      if (!cur) return prev;
                      return { ...prev, [board.sheetKey]: { ...cur, comment } };
                    });
                  }}
                />
                <button type="submit" className="esi-vault-desk__chip" disabled={busy}>
                  Trace
                </button>
              </form>
            ) : null}
          </div>
        );
      })}

      {history.length > 0 ? (
        <div className="esi-pinup-history" aria-label="Pinup history">
          <p className="esi-vault-desk__kicker">History</p>
          <ol className="esi-pinup-time">
            {history.map((m) => (
              <li key={`h-${m.id}`}>
                <time dateTime={m.createdAt}>{pinupAgeCopy(m.createdAt)}</time>
                <span>{portionWord(m.portion)}</span>
                <span>{m.pieceKind === "seal" ? "Seal" : "Moment"}</span>
                <span>{m.label}</span>
                {m.comment ? <span>{m.comment}</span> : null}
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </div>
  );
}
