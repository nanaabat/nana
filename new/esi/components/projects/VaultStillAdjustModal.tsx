"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  VAULT_STILL_FRAME,
  clampTransform,
  coverScale,
  exportStillCropJpeg,
  type StillCropTransform,
} from "@/lib/projects/vault-still-crop";

type Props = {
  /** Object URL or existing still URL to adjust. */
  src: string;
  title?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: (file: File) => void | Promise<void>;
};

const DEFAULT: StillCropTransform = { scale: 1, offsetX: 0, offsetY: 0 };

/**
 * Instagram-like still adjust: pinch/zoom + drag pan inside a portrait frame, then export.
 */
export function VaultStillAdjustModal({ src, title, busy = false, onCancel, onConfirm }: Props) {
  const imgRef = useRef<HTMLImageElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const [ready, setReady] = useState(false);
  const [natural, setNatural] = useState({ w: 0, h: 0 });
  const [t, setT] = useState<StillCropTransform>(DEFAULT);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setT(DEFAULT);
    setReady(false);
    setErr(null);
  }, [src]);

  const onImgLoad = useCallback(() => {
    const img = imgRef.current;
    if (!img) return;
    setNatural({ w: img.naturalWidth, h: img.naturalHeight });
    setReady(true);
  }, []);

  const apply = useCallback(
    (next: StillCropTransform) => {
      if (!natural.w) return;
      setT(clampTransform(natural.w, natural.h, VAULT_STILL_FRAME, next));
    },
    [natural.h, natural.w],
  );

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (!ready || busy) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = { x: e.clientX, y: e.clientY, ox: t.offsetX, oy: t.offsetY };
    },
    [busy, ready, t.offsetX, t.offsetY],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      const d = dragRef.current;
      const stage = stageRef.current;
      if (!d || !stage || !natural.w) return;
      const rect = stage.getBoundingClientRect();
      const base = coverScale(natural.w, natural.h, VAULT_STILL_FRAME);
      const zoom = base * t.scale;
      // Map pointer delta to normalized offset (frame cover margin).
      const drawnW = (natural.w * zoom * rect.width) / VAULT_STILL_FRAME.width;
      const drawnH = (natural.h * zoom * rect.height) / VAULT_STILL_FRAME.height;
      const maxX = Math.max(1, (drawnW - rect.width) / 2);
      const maxY = Math.max(1, (drawnH - rect.height) / 2);
      const dx = (e.clientX - d.x) / maxX;
      const dy = (e.clientY - d.y) / maxY;
      apply({ scale: t.scale, offsetX: d.ox + dx, offsetY: d.oy + dy });
    },
    [apply, natural.h, natural.w, t.scale],
  );

  const endDrag = useCallback(() => {
    dragRef.current = null;
  }, []);

  const onWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault();
      if (!ready || busy) return;
      const delta = e.deltaY > 0 ? -0.08 : 0.08;
      apply({ ...t, scale: t.scale + delta });
    },
    [apply, busy, ready, t],
  );

  const handleDone = useCallback(async () => {
    const img = imgRef.current;
    if (!img || !ready) return;
    setErr(null);
    try {
      const blob = await exportStillCropJpeg(img, VAULT_STILL_FRAME, t);
      const file = new File([blob], "vault-still.jpg", { type: "image/jpeg" });
      await onConfirm(file);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not save still");
    }
  }, [onConfirm, ready, t]);

  // CSS preview transform: cover-fit then user scale/pan
  const previewStyle = (() => {
    if (!ready || !natural.w) return { opacity: 0.4 };
    const base = coverScale(natural.w, natural.h, VAULT_STILL_FRAME);
    const zoom = base * t.scale;
    // In a 100%×100% stage matching frame aspect, image natural mapped via % of frame.
    const wPct = (natural.w * zoom * 100) / VAULT_STILL_FRAME.width;
    const hPct = (natural.h * zoom * 100) / VAULT_STILL_FRAME.height;
    const max = {
      x: Math.max(0, (wPct - 100) / 2),
      y: Math.max(0, (hPct - 100) / 2),
    };
    const tx = t.offsetX * max.x;
    const ty = t.offsetY * max.y;
    return {
      width: `${wPct}%`,
      height: `${hPct}%`,
      left: "50%",
      top: "50%",
      transform: `translate(calc(-50% + ${tx}%), calc(-50% + ${ty}%))`,
    } as const;
  })();

  return (
    <div className="esi-still-adjust" role="dialog" aria-modal="true" aria-label="Adjust still">
      <div className="esi-still-adjust__scrim" onClick={busy ? undefined : onCancel} />
      <div className="esi-still-adjust__sheet">
        <header className="esi-still-adjust__head">
          <button type="button" className="esi-still-adjust__ghost" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <p className="esi-still-adjust__title">{title || "Adjust still"}</p>
          <button
            type="button"
            className="esi-still-adjust__done"
            onClick={() => void handleDone()}
            disabled={busy || !ready}
          >
            {busy ? "Saving…" : "Done"}
          </button>
        </header>

        <div
          ref={stageRef}
          className="esi-still-adjust__stage"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onWheel={onWheel}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imgRef}
            src={src}
            alt=""
            className="esi-still-adjust__img"
            style={previewStyle}
            draggable={false}
            crossOrigin={/^https?:\/\//i.test(src) ? "anonymous" : undefined}
            onLoad={onImgLoad}
          />
          <div className="esi-still-adjust__frame" aria-hidden />
        </div>

        <div className="esi-still-adjust__controls">
          <label className="esi-still-adjust__zoom">
            <span>Zoom</span>
            <input
              type="range"
              min={1}
              max={3}
              step={0.01}
              value={t.scale}
              disabled={!ready || busy}
              onChange={(e) => apply({ ...t, scale: Number(e.target.value) })}
            />
          </label>
          <p className="esi-still-adjust__hint">Drag to reposition. Scroll or zoom to crop like Instagram.</p>
          {err ? <p className="esi-still-adjust__err">{err}</p> : null}
        </div>
      </div>
    </div>
  );
}
