"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

import {
  buildDockPositionStyle,
  clampDockSlide,
  DEFAULT_DOCK_SLIDE_BOUNDS,
  DOCK_DRAG_THRESHOLD_PX,
  isDockDraggableViewport,
  readStoredDockPlacement,
  resolveSnapEdge,
  slideFromPointer,
  type DockEdge,
  type DockPlacement,
  type DockSlideBounds,
} from "@/lib/ui/draggable-dock-math";

export type { DockEdge, DockPlacement, DockSlideBounds };

type Options = {
  slideBounds?: DockSlideBounds;
  edgeInset?: string;
  disableAtMinWidth?: number;
};

export function useDraggableDock(storageKey: string, options: Options = {}) {
  const slideBounds = options.slideBounds ?? DEFAULT_DOCK_SLIDE_BOUNDS;
  const edgeInset = options.edgeInset ?? "4.25rem";
  const disableAtMinWidth = options.disableAtMinWidth;

  const [placement, setPlacement] = useState<DockPlacement>({ edge: "bottom", slide: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragPoint, setDragPoint] = useState<{ x: number; y: number } | null>(null);
  const [isDraggable, setIsDraggable] = useState(() =>
    disableAtMinWidth == null
      ? true
      : typeof window !== "undefined" && isDockDraggableViewport(disableAtMinWidth),
  );
  const dragRef = useRef<{ pointerId: number | null; captureEl: HTMLElement | null } | null>(null);

  useEffect(() => {
    if (disableAtMinWidth == null || typeof window === "undefined") return;
    const mq = window.matchMedia(`(max-width: ${disableAtMinWidth - 1}px)`);
    const sync = () => setIsDraggable(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [disableAtMinWidth]);

  useEffect(() => {
    if (!isDraggable) return;
    setPlacement(readStoredDockPlacement(storageKey, slideBounds));
  }, [storageKey, slideBounds.min, slideBounds.max, isDraggable]);

  const persistPlacement = useCallback(
    (next: DockPlacement) => {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        /* ignore */
      }
    },
    [storageKey],
  );

  const beginDrag = useCallback(
    (clientX: number, clientY: number, pointerId: number | null, captureEl: HTMLElement | null) => {
      if (!isDraggable) return;
      dragRef.current = { pointerId, captureEl };
      setDragPoint({ x: clientX, y: clientY });
      setDragging(true);
    },
    [isDraggable],
  );

  const onDragHandleDown = useCallback(
    (clientX: number, clientY: number) => beginDrag(clientX, clientY, null, null),
    [beginDrag],
  );

  const onDragPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      if (!isDraggable) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      beginDrag(e.clientX, e.clientY, e.pointerId, e.currentTarget);
    },
    [beginDrag, isDraggable],
  );

  useEffect(() => {
    if (!dragging) return;

    const endDrag = (clientX: number, clientY: number, e?: PointerEvent) => {
      const drag = dragRef.current;
      if (drag?.captureEl && drag.pointerId != null) {
        try {
          if (drag.captureEl.hasPointerCapture(drag.pointerId)) {
            drag.captureEl.releasePointerCapture(drag.pointerId);
          }
        } catch {
          /* ignore */
        }
      }
      if (e && drag?.pointerId != null && e.pointerId !== drag.pointerId) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const edge = resolveSnapEdge(clientX, clientY, vw, vh);
      const slide = clampDockSlide(slideFromPointer(edge, clientX, clientY, vw, vh), slideBounds);
      const next: DockPlacement = { edge, slide };
      setPlacement(next);
      persistPlacement(next);
      setDragPoint(null);
      setDragging(false);
      dragRef.current = null;
    };

    const onPointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      if (drag.pointerId != null && e.pointerId !== drag.pointerId) return;
      e.preventDefault();
      setDragPoint({ x: e.clientX, y: e.clientY });
    };

    const onPointerUp = (e: PointerEvent) => endDrag(e.clientX, e.clientY, e);

    window.addEventListener("pointermove", onPointerMove, { passive: false });
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [dragging, persistPlacement, slideBounds]);

  const positionStyle = isDraggable
    ? buildDockPositionStyle({ placement, edgeInset, dragPoint: dragging ? dragPoint : null })
    : undefined;

  return {
    edge: placement.edge,
    slide: placement.slide,
    dragging: isDraggable && dragging,
    isDraggable,
    dragThresholdPx: DOCK_DRAG_THRESHOLD_PX,
    onDragHandleDown,
    onDragPointerDown,
    positionStyle,
  };
}
