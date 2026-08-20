"use client";

import { useRef, type PointerEvent, type ReactNode, type WheelEvent } from "react";
import {
  II1_FOCAL_DEFAULT,
  ii1FocalStyle,
  panIi1Focal,
  pinchIi1Focal,
  zoomIi1Focal,
  type Ii1MediaFocal,
} from "@/lib/morpho/media-focal";
import type { Ii1MediaKind } from "@/lib/morpho/post-formats";

type Props = {
  url: string;
  mediaKind?: Ii1MediaKind | "photo" | "video" | "pdf";
  className?: string;
  alt?: string;
  focal?: Ii1MediaFocal;
  editable?: boolean;
  onFocalChange?: (focal: Ii1MediaFocal) => void;
  children?: ReactNode;
};

function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function Ii1FrameMedia({
  url,
  mediaKind = "image",
  className = "",
  alt = "",
  focal,
  editable = false,
  onFocalChange,
  children,
}: Props) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const pointers = useRef<Map<number, { x: number; y: number }>>(new Map());
  const drag = useRef<{
    pointerId: number;
    x: number;
    y: number;
    focal: Ii1MediaFocal;
    moved: boolean;
  } | null>(null);
  const pinch = useRef<{
    startDist: number;
    focal: Ii1MediaFocal;
  } | null>(null);

  const style = ii1FocalStyle(focal);
  const video = mediaKind === "video";

  function currentFocal(): Ii1MediaFocal {
    return focal ?? { ...II1_FOCAL_DEFAULT };
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (!editable || !onFocalChange) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size >= 2) {
      const pts = [...pointers.current.values()];
      pinch.current = {
        startDist: distance(pts[0]!, pts[1]!),
        focal: currentFocal(),
      };
      drag.current = null;
      return;
    }
    drag.current = {
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      focal: currentFocal(),
      moved: false,
    };
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!editable || !onFocalChange) return;
    if (pointers.current.has(e.pointerId)) {
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (pinch.current && pointers.current.size >= 2) {
      e.stopPropagation();
      e.preventDefault();
      const pts = [...pointers.current.values()];
      onFocalChange(pinchIi1Focal(pinch.current.focal, pinch.current.startDist, distance(pts[0]!, pts[1]!)));
      return;
    }
    const state = drag.current;
    if (!state || state.pointerId !== e.pointerId) return;
    const dx = e.clientX - state.x;
    const dy = e.clientY - state.y;
    if (!state.moved && Math.hypot(dx, dy) < 4) return;
    state.moved = true;
    e.stopPropagation();
    e.preventDefault();
    const box = boxRef.current?.getBoundingClientRect();
    if (!box) return;
    onFocalChange(panIi1Focal(state.focal, dx, dy, { w: box.width, h: box.height }));
  }

  function endPointer(e: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(e.pointerId);
    if (drag.current?.pointerId === e.pointerId) drag.current = null;
    if (pointers.current.size < 2) pinch.current = null;
  }

  function onWheel(e: WheelEvent<HTMLDivElement>) {
    if (!editable || !onFocalChange) return;
    e.preventDefault();
    e.stopPropagation();
    const next = currentFocal().zoom + (e.deltaY < 0 ? 0.08 : -0.08);
    onFocalChange(zoomIi1Focal(currentFocal(), next));
  }

  return (
    <div
      ref={boxRef}
      className={`ii1-frame${editable ? " is-framing" : ""}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endPointer}
      onPointerCancel={endPointer}
      onWheel={onWheel}
    >
      {children ??
        (video ? (
          <video className={className} src={url} muted playsInline preload="metadata" style={style} />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img className={className} src={url} alt={alt} style={style} />
        ))}
    </div>
  );
}
