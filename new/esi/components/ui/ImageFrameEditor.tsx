"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type ProfileAvatarCropProps = {
  file?: File;
  imageUrl?: string;
  onCancel: () => void;
  onConfirm: (dataUrl: string) => void;
};

const VIEWPORT = 280;
const EXPORT = 512;

/** Instagram-style circular profile photo crop — drag + zoom inside the circle. */
export function ProfileAvatarCrop({ file, imageUrl, onCancel, onConfirm }: ProfileAvatarCropProps) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const dragStart = useRef({ x: 0, y: 0, ox: 0, oy: 0 });

  useEffect(() => {
    let url: string | null = null;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => setImage(img);

    if (file) {
      url = URL.createObjectURL(file);
      img.src = url;
    } else if (imageUrl) {
      img.src = imageUrl;
    }

    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [file, imageUrl]);

  useEffect(() => {
    if (!image) return;
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }, [image]);

  const baseScale = image
    ? Math.max(VIEWPORT / image.width, VIEWPORT / image.height)
    : 1;

  function onPointerDown(e: React.PointerEvent) {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStart.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!dragging) return;
    setOffset({
      x: dragStart.current.ox + (e.clientX - dragStart.current.x),
      y: dragStart.current.oy + (e.clientY - dragStart.current.y),
    });
  }

  function onPointerUp(e: React.PointerEvent) {
    setDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  }

  const exportCrop = useCallback(() => {
    if (!image) return;
    setExportError(null);
    const canvas = document.createElement("canvas");
    canvas.width = EXPORT;
    canvas.height = EXPORT;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const scale = baseScale * zoom;
    const ratio = EXPORT / VIEWPORT;
    const w = image.width * scale * ratio;
    const h = image.height * scale * ratio;
    const x = (EXPORT - w) / 2 + offset.x * ratio;
    const y = (EXPORT - h) / 2 + offset.y * ratio;

    try {
      ctx.drawImage(image, x, y, w, h);
      onConfirm(canvas.toDataURL("image/jpeg", 0.92));
    } catch {
      setExportError("Could not export this photo. Try Upload new instead.");
    }
  }, [baseScale, image, offset.x, offset.y, onConfirm, zoom]);

  const imgTransform = image
    ? {
        width: image.width * baseScale * zoom,
        height: image.height * baseScale * zoom,
        left: (VIEWPORT - image.width * baseScale * zoom) / 2 + offset.x,
        top: (VIEWPORT - image.height * baseScale * zoom) / 2 + offset.y,
      }
    : null;

  return (
    <div className="esi-avatar-crop" role="dialog" aria-modal="true" aria-label="Adjust profile photo">
      <div className="esi-avatar-crop__backdrop" onClick={onCancel} aria-hidden />
      <div className="esi-avatar-crop__sheet">
        <p className="esi-avatar-crop__title">Move and scale</p>
        <p className="esi-avatar-crop__hint">Drag the photo · pinch or slide to zoom</p>

        <div
          className="esi-avatar-crop__viewport"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          {image && imgTransform ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={image.src}
              alt=""
              className="esi-avatar-crop__image"
              style={{
                width: imgTransform.width,
                height: imgTransform.height,
                left: imgTransform.left,
                top: imgTransform.top,
              }}
              draggable={false}
            />
          ) : (
            <div className="esi-avatar-crop__loading">Loading…</div>
          )}
          <div className="esi-avatar-crop__mask" aria-hidden />
          <div className="esi-avatar-crop__ring" aria-hidden />
        </div>

        <label className="esi-avatar-crop__zoom">
          <span>Zoom</span>
          <input
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
          />
        </label>

        <div className="esi-avatar-crop__actions">
          <button type="button" className="esi-avatar-crop__btn esi-avatar-crop__btn--ghost" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="esi-avatar-crop__btn" onClick={exportCrop} disabled={!image}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

type FramedImageProps = {
  src: string;
  alt?: string;
  className?: string;
  objectPosition?: string;
  editable?: boolean;
  onPositionChange?: (position: string) => void;
};

/** Feed media framing — drag focal point when expanded (not used on avatar). */
export function FramedImage({
  src,
  alt = "",
  className = "",
  objectPosition = "50% 50%",
  editable = false,
  onPositionChange,
}: FramedImageProps) {
  const [pos, setPos] = useState(objectPosition);
  const dragging = useRef(false);
  const start = useRef({ x: 0, y: 0, pos: "50% 50%" });

  useEffect(() => {
    setPos(objectPosition);
  }, [objectPosition]);

  function parsePos(value: string): { x: number; y: number } {
    const [x, y] = value.split(/\s+/);
    return { x: parseFloat(x) || 50, y: parseFloat(y) || 50 };
  }

  return (
    <div
      className={`esi-framed-image${editable ? " is-editable" : ""} ${className}`.trim()}
      onPointerDown={(e) => {
        if (!editable) return;
        e.stopPropagation();
        dragging.current = true;
        start.current = { x: e.clientX, y: e.clientY, pos };
      }}
      onPointerMove={(e) => {
        if (!dragging.current || !editable) return;
        const { x, y } = parsePos(start.current.pos);
        const nx = Math.min(100, Math.max(0, x - (e.clientX - start.current.x) * 0.15));
        const ny = Math.min(100, Math.max(0, y - (e.clientY - start.current.y) * 0.15));
        setPos(`${nx.toFixed(1)}% ${ny.toFixed(1)}%`);
      }}
      onPointerUp={() => {
        if (dragging.current && editable) onPositionChange?.(pos);
        dragging.current = false;
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} style={{ objectPosition: pos }} className="esi-framed-image__img" />
    </div>
  );
}
