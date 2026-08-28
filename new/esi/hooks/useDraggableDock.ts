"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type DockPos = { x: number; y: number };

export type DraggableDockBounds = {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
};

const DEFAULT_BOUNDS: DraggableDockBounds = {
  minX: -160,
  maxX: 160,
  minY: -220,
  maxY: 220,
};

function clampPos(pos: DockPos, bounds: DraggableDockBounds): DockPos {
  return {
    x: Math.max(bounds.minX, Math.min(bounds.maxX, pos.x)),
    y: Math.max(bounds.minY, Math.min(bounds.maxY, pos.y)),
  };
}

function readStoredPos(storageKey: string, bounds: DraggableDockBounds): DockPos {
  if (typeof window === "undefined") return { x: 0, y: 0 };
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return { x: 0, y: 0 };
    const parsed = JSON.parse(raw) as DockPos;
    if (typeof parsed.x === "number" && typeof parsed.y === "number") {
      return clampPos(parsed, bounds);
    }
  } catch {
    /* ignore */
  }
  return { x: 0, y: 0 };
}

type Options = {
  bounds?: DraggableDockBounds;
  /** CSS calc base for `bottom`, before safe-area and offset.y */
  bottomBase?: string;
  /** When viewport is at least this wide, drag and stored offset are disabled. */
  disableAtMinWidth?: number;
};

/** Draggable floating dock position (Line dock, Search dock, etc.). */
export function useDraggableDock(storageKey: string, options: Options = {}) {
  const bounds = options.bounds ?? DEFAULT_BOUNDS;
  const bottomBase = options.bottomBase ?? "4.25rem";
  const disableAtMinWidth = options.disableAtMinWidth;

  const [offset, setOffset] = useState<DockPos>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [isDraggable, setIsDraggable] = useState(() => disableAtMinWidth == null);
  const dragRef = useRef<{ startX: number; startY: number; baseX: number; baseY: number } | null>(
    null,
  );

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
    setOffset(readStoredPos(storageKey, bounds));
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

  const onDragHandleDown = useCallback(
    (clientX: number, clientY: number) => {
      if (!isDraggable) return;
      dragRef.current = {
        startX: clientX,
        startY: clientY,
        baseX: offset.x,
        baseY: offset.y,
      };
      setDragging(true);
    },
    [isDraggable, offset.x, offset.y],
  );

  useEffect(() => {
    if (!dragging) return;

    const onMove = (clientX: number, clientY: number) => {
      const drag = dragRef.current;
      if (!drag) return;
      const next = clampPos(
        {
          x: drag.baseX + (clientX - drag.startX),
          y: drag.baseY - (clientY - drag.startY),
        },
        bounds,
      );
      setOffset(next);
    };

    const onPointerMove = (e: PointerEvent) => onMove(e.clientX, e.clientY);
    const onPointerUp = () => {
      setDragging(false);
      dragRef.current = null;
      setOffset((current) => {
        persistPos(current);
        return current;
      });
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [dragging, persistPos, bounds]);

  const positionStyle = isDraggable
    ? ({
        left: `calc(50% + ${offset.x}px)`,
        bottom: `calc(${bottomBase} + env(safe-area-inset-bottom, 0px) + ${offset.y}px)`,
      } as const)
    : undefined;

  return {
    offset,
    dragging: isDraggable && dragging,
    isDraggable,
    onDragHandleDown,
    positionStyle,
  };
}
