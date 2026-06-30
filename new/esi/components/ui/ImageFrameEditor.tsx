"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type ImageCropDialogProps = {
  file: File;
  onCancel: () => void;
  onConfirm: (dataUrl: string) => void;
  aspect?: number;
  title?: string;
};

/** Square crop + zoom before upload. */
export function ImageCropDialog({
  file,
  onCancel,
  onConfirm,
  aspect = 1,
  title = "Adjust photo",
}: ImageCropDialogProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0, ox: 0, oy: 0 });
  const [image, setImage] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => setImage(img);
    img.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const renderPreview = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !image) return;
    const size = 280;
    canvas.width = size;
    canvas.height = size / aspect;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#111";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const scale = Math.max(canvas.width / image.width, canvas.height / image.height) * zoom;
    const w = image.width * scale;
    const h = image.height * scale;
    const x = (canvas.width - w) / 2 + offset.x;
    const y = (canvas.height - h) / 2 + offset.y;
    ctx.drawImage(image, x, y, w, h);
  }, [aspect, image, offset.x, offset.y, zoom]);

  useEffect(() => {
    renderPreview();
  }, [renderPreview]);

  function exportCrop() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    onConfirm(canvas.toDataURL("image/jpeg", 0.88));
  }

  return (
    <div className="esi-image-crop" role="dialog" aria-modal="true" aria-label={title}>
      <div className="esi-image-crop__panel">
        <p className="esi-image-crop__title">{title}</p>
        <p className="esi-image-crop__hint">Drag to reposition · zoom to fit the frame</p>
        <div
          className="esi-image-crop__stage"
          onPointerDown={(e) => {
            setDragging(true);
            dragStart.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
          }}
          onPointerMove={(e) => {
            if (!dragging) return;
            setOffset({
              x: dragStart.current.ox + (e.clientX - dragStart.current.x),
              y: dragStart.current.oy + (e.clientY - dragStart.current.y),
            });
          }}
          onPointerUp={() => setDragging(false)}
          onPointerLeave={() => setDragging(false)}
        >
          <canvas ref={canvasRef} className="esi-image-crop__canvas" />
        </div>
        <label className="esi-image-crop__zoom">
          <span>Zoom</span>
          <input
            type="range"
            min={1}
            max={3}
            step={0.02}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
          />
        </label>
        <div className="esi-image-crop__actions">
          <button type="button" className="esi-public-profile__edit-btn esi-public-profile__edit-btn--ghost" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="esi-public-profile__edit-btn" onClick={exportCrop}>
            Use photo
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

/** Image in a fixed frame — drag to adjust focal point when editable. */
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
        dragging.current = true;
        start.current = { x: e.clientX, y: e.clientY, pos };
      }}
      onPointerMove={(e) => {
        if (!dragging.current || !editable) return;
        const { x, y } = parsePos(start.current.pos);
        const nx = Math.min(100, Math.max(0, x - (e.clientX - start.current.x) * 0.15));
        const ny = Math.min(100, Math.max(0, y - (e.clientY - start.current.y) * 0.15));
        const next = `${nx.toFixed(1)}% ${ny.toFixed(1)}%`;
        setPos(next);
      }}
      onPointerUp={() => {
        if (dragging.current && editable) onPositionChange?.(pos);
        dragging.current = false;
      }}
      onPointerLeave={() => {
        if (dragging.current && editable) onPositionChange?.(pos);
        dragging.current = false;
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} style={{ objectPosition: pos }} className="esi-framed-image__img" />
      {editable ? <span className="esi-framed-image__hint">Drag to adjust</span> : null}
    </div>
  );
}
