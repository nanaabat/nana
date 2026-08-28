"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

import {
  clampDockPos,
  DEFAULT_DOCK_BOUNDS,
  DOCK_DRAG_THRESHOLD_PX,
  isDockDraggableViewport,
  readStoredDockPos,
  type DockPos,
  type DraggableDockBounds,
} from "@/lib/ui/draggable-dock-math";

export type { DockPos, DraggableDockBounds };

type Options = {
  bounds?: DraggableDockBounds;
  /** CSS calc base for `bottom`, before safe-area and offset.y */
  bottomBase?: string;
  /** When viewport is at least this wide, drag and stored offset are disabled. */
  disableAtMinWidth?: number;
};

/** Draggable floating dock position (Line dock, Search dock, etc.). */
export function useDraggableDock(storageKey: string, options: Options = {}) {
  const bounds = options.bounds ?? DEFAULT_DOCK_BOUNDS;
  const bottomBase = options.bottomBase ?? "4.25rem";
  const disableAtMinWidth = options.disableAtMinWidth;

  const [offset, setOffset] = useState<DockPos>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [isDraggable, setIsDraggable] = useState(() =>
    disableAtMinWidth == null
      ? true
      : typeof window !== "undefined" && isDockDraggableViewport(disableAtMinWidth),
  );
  const dragRef = useRef<{
    startX: number;
    startY: number;
    baseX: number;
    baseY: number;
    pointerId: number | null;
    captureEl: HTMLElement | null;
  } | null>(null);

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
    setOffset(readStoredDockPos(storageKey, bounds));
  }, [storageKey, bounds.minX, bounds.maxX, bounds.minY, bounds.maxY, isDraggable]);

  const persistPos = useCallback(
    (pos: DockPos) => {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(pos));
      } catch {
        /* ignore */
      }
    },
    [storageKey],
  );

  const beginDrag = useCallback(
    (clientX: number, clientY: number, pointerId: number | null, captureEl: HTMLElement | null) => {
      if (!isDraggable) return;
      dragRef.current = {
        startX: clientX,
        startY: clientY,
        baseX: offset.x,
        baseY: offset.y,
        pointerId,
        captureEl,
      };
      setDragging(true);
    },
    [isDraggable, offset.x, offset.y],
  );

  const onDragHandleDown = useCallback(
    (clientX: number, clientY: number) => {
      beginDrag(clientX, clientY, null, null);
    },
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

    const onMove = (clientX: number, clientY: number) => {
      const drag = dragRef.current;
      if (!drag) return;
      const next = clampDockPos(
        {
          x: drag.baseX + (clientX - drag.startX),
          y: drag.baseY - (clientY - drag.startY),
        },
        bounds,
      );
      setOffset(next);
    };

    const onPointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      if (drag.pointerId != null && e.pointerId !== drag.pointerId) return;
      e.preventDefault();
      onMove(e.clientX, e.clientY);
    };

    const endDrag = (e?: PointerEvent) => {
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
      setDragging(false);
      dragRef.current = null;
      setOffset((current) => {
        persistPos(current);
        return current;
      });
    };

    window.addEventListener("pointermove", onPointerMove, { passive: false });
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", endDrag);
      window.removeEventListener("pointercancel", endDrag);
    };
  }, [dragging, persistPos, bounds]);

  const positionStyle = isDraggable
    ? ({
        left: `calc(50% + ${offset.x}px)`,
        bottom: `calc(${bottomBase} + env(safe-area-inset-bottom, 0px) + ${offset.y}px)`,
        transform: "translateX(-50%)",
      } as const)
    : undefined;

  return {
    offset,
    dragging: isDraggable && dragging,
    isDraggable,
    dragThresholdPx: DOCK_DRAG_THRESHOLD_PX,
    onDragHandleDown,
    onDragPointerDown,
    positionStyle,
  };
}
