export type DockPos = { x: number; y: number };

export type DraggableDockBounds = {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
};

export const DEFAULT_DOCK_BOUNDS: DraggableDockBounds = {
  minX: -160,
  maxX: 160,
  minY: -220,
  maxY: 220,
};

/** Pixels before a pointer move counts as drag (not tap). */
export const DOCK_DRAG_THRESHOLD_PX = 8;

export function clampDockPos(pos: DockPos, bounds: DraggableDockBounds): DockPos {
  return {
    x: Math.max(bounds.minX, Math.min(bounds.maxX, pos.x)),
    y: Math.max(bounds.minY, Math.min(bounds.maxY, pos.y)),
  };
}

export function readStoredDockPos(
  storageKey: string,
  bounds: DraggableDockBounds = DEFAULT_DOCK_BOUNDS,
): DockPos {
  if (typeof window === "undefined") return { x: 0, y: 0 };
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return { x: 0, y: 0 };
    const parsed = JSON.parse(raw) as DockPos;
    if (typeof parsed.x === "number" && typeof parsed.y === "number") {
      return clampDockPos(parsed, bounds);
    }
  } catch {
    /* ignore */
  }
  return { x: 0, y: 0 };
}

export function isDockDraggableViewport(disableAtMinWidth: number): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia(`(max-width: ${disableAtMinWidth - 1}px)`).matches;
}
