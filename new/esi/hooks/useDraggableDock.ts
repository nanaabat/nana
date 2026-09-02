"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

import {
  midpointOfPointers,
  movementExceedsDragThreshold,
  shouldBeginDockReposition,
  shouldStartDockRepositionImmediately,
  type DockPointerSample,
} from "@/lib/ui/dock-gesture";
import {
  buildDockPositionStyle,
  clampDockSlideForViewport,
  DEFAULT_DOCK_SLIDE_BOUNDS,
  DOCK_DRAG_THRESHOLD_PX,
  isDockDraggableViewport,
  isVerticalDockEdge,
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
  expanded?: boolean;
  /** Pin to bottom edge; no drag (match phone tab chrome). */
  lockedBottom?: boolean;
};

type PointerSample = DockPointerSample & { type: string };

function releaseCapture(el: HTMLElement | null, pointerId: number | null) {
  if (!el || pointerId == null) return;
  try {
    if (el.hasPointerCapture(pointerId)) el.releasePointerCapture(pointerId);
  } catch {
    /* ignore */
  }
}

export function useDraggableDock(storageKey: string, options: Options = {}) {
  const slideBounds = options.slideBounds ?? DEFAULT_DOCK_SLIDE_BOUNDS;
  const edgeInset = options.edgeInset ?? "4.25rem";
  const disableAtMinWidth = options.disableAtMinWidth;
  const expanded = options.expanded ?? false;
  const lockedBottom = options.lockedBottom === true;

  const [placement, setPlacement] = useState<DockPlacement>({ edge: "bottom", slide: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragPoint, setDragPoint] = useState<{ x: number; y: number } | null>(null);
  const [isDraggable, setIsDraggable] = useState(() => {
    if (lockedBottom) return false;
    return disableAtMinWidth == null
      ? true
      : typeof window !== "undefined" && isDockDraggableViewport(disableAtMinWidth);
  });
  const [activePointerCount, setActivePointerCount] = useState(0);
  const pointersRef = useRef(new Map<number, PointerSample>());
  const mouseArmRef = useRef<DockPointerSample | null>(null);
  const captureElRef = useRef<HTMLElement | null>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    draggingRef.current = dragging;
  }, [dragging]);

  useEffect(() => {
    if (lockedBottom) {
      setIsDraggable(false);
      setPlacement({ edge: "bottom", slide: 0 });
      return;
    }
    if (disableAtMinWidth == null || typeof window === "undefined") return;
    const mq = window.matchMedia(`(max-width: ${disableAtMinWidth - 1}px)`);
    const sync = () => setIsDraggable(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [disableAtMinWidth, lockedBottom]);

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

  const syncPointerCount = useCallback(() => {
    setActivePointerCount(pointersRef.current.size);
  }, []);

  const beginDragAt = useCallback(
    (clientX: number, clientY: number, captureEl: HTMLElement | null) => {
      if (!isDraggable) return;
      captureElRef.current = captureEl;
      setDragPoint({ x: clientX, y: clientY });
      setDragging(true);
    },
    [isDraggable],
  );

  const onDragHandleDown = useCallback(
    (clientX: number, clientY: number) => beginDragAt(clientX, clientY, null),
    [beginDragAt],
  );

  const tryBeginFromPointers = useCallback(
    (pointerType: string, captureEl: HTMLElement | null) => {
      const count = pointersRef.current.size;
      if (!shouldBeginDockReposition({ pointerType, activePointerCount: count })) return false;
      const mid = midpointOfPointers(pointersRef.current.values());
      if (!mid) return false;
      beginDragAt(mid.x, mid.y, captureEl);
      mouseArmRef.current = null;
      return true;
    },
    [beginDragAt],
  );

  const onRepositionPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      if (!isDraggable) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
      syncPointerCount();
      if (
        shouldStartDockRepositionImmediately({
          pointerType: e.pointerType,
          activePointerCount: pointersRef.current.size,
        })
      ) {
        e.preventDefault();
        e.stopPropagation();
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
        captureElRef.current = e.currentTarget;
        tryBeginFromPointers(e.pointerType, e.currentTarget);
        return;
      }
      if (e.pointerType !== "touch") {
        mouseArmRef.current = { x: e.clientX, y: e.clientY };
      }
    },
    [isDraggable, syncPointerCount, tryBeginFromPointers],
  );

  const onDragPointerDown = onRepositionPointerDown;

  const onRepositionPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      if (!isDraggable) return;
      if (!pointersRef.current.has(e.pointerId) && !draggingRef.current) return;
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
      if (draggingRef.current) {
        const mid = midpointOfPointers(pointersRef.current.values());
        if (mid) setDragPoint(mid);
        e.preventDefault();
        return;
      }
      if (
        shouldBeginDockReposition({
          pointerType: e.pointerType,
          activePointerCount: pointersRef.current.size,
        })
      ) {
        tryBeginFromPointers(e.pointerType, e.currentTarget);
        return;
      }
      const arm = mouseArmRef.current;
      if (arm && e.pointerType !== "touch") {
        if (!movementExceedsDragThreshold(e.clientX - arm.x, e.clientY - arm.y, DOCK_DRAG_THRESHOLD_PX)) {
          return;
        }
        mouseArmRef.current = null;
        beginDragAt(arm.x, arm.y, e.currentTarget);
      }
    },
    [beginDragAt, isDraggable, tryBeginFromPointers],
  );

  const onRepositionPointerUp = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      pointersRef.current.delete(e.pointerId);
      mouseArmRef.current = null;
      releaseCapture(e.currentTarget, e.pointerId);
      syncPointerCount();
    },
    [syncPointerCount],
  );

  useEffect(() => {
    if (!dragging && activePointerCount === 0) return;

    const endDrag = (clientX: number, clientY: number) => {
      const el = captureElRef.current;
      for (const id of pointersRef.current.keys()) {
        releaseCapture(el, id);
      }
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const edge = resolveSnapEdge(clientX, clientY, vw, vh);
      const slide = clampDockSlideForViewport(
        edge,
        slideFromPointer(edge, clientX, clientY, vw, vh),
        vw,
        vh,
        slideBounds,
      );
      const next: DockPlacement = { edge, slide };
      setPlacement(next);
      persistPlacement(next);
      setDragPoint(null);
      setDragging(false);
      captureElRef.current = null;
      pointersRef.current.clear();
      mouseArmRef.current = null;
      setActivePointerCount(0);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!pointersRef.current.has(e.pointerId) && !draggingRef.current) return;
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
      if (!draggingRef.current) return;
      const mid = midpointOfPointers(pointersRef.current.values());
      if (mid) setDragPoint(mid);
      e.preventDefault();
    };

    const onPointerUp = (e: PointerEvent) => {
      pointersRef.current.delete(e.pointerId);
      setActivePointerCount(pointersRef.current.size);
      if (!draggingRef.current) return;
      if (
        shouldBeginDockReposition({
          pointerType: e.pointerType,
          activePointerCount: pointersRef.current.size,
        })
      ) {
        const mid = midpointOfPointers(pointersRef.current.values());
        if (mid) setDragPoint(mid);
        return;
      }
      const mid = midpointOfPointers(pointersRef.current.values()) ?? { x: e.clientX, y: e.clientY };
      endDrag(mid.x, mid.y);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: false });
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [activePointerCount, dragging, persistPlacement, slideBounds]);

  const positionStyle = isDraggable
    ? buildDockPositionStyle({
        placement,
        edgeInset,
        dragPoint: dragging ? dragPoint : null,
        expanded,
      })
    : undefined;

  const repositionPointerHandlers = isDraggable
    ? {
        onPointerDown: onRepositionPointerDown,
        onPointerMove: onRepositionPointerMove,
        onPointerUp: onRepositionPointerUp,
        onPointerCancel: onRepositionPointerUp,
      }
    : {};

  return {
    edge: placement.edge,
    slide: placement.slide,
    dragging: isDraggable && dragging,
    isDraggable,
    isVertical: isVerticalDockEdge(placement.edge),
    dragThresholdPx: DOCK_DRAG_THRESHOLD_PX,
    onDragHandleDown,
    onDragPointerDown,
    repositionPointerHandlers,
    positionStyle,
  };
}
