import type { CSSProperties } from "react";

export type DockEdge = "top" | "bottom" | "left" | "right";
export type DockPlacement = { edge: DockEdge; slide: number };
export type DockPos = { x: number; y: number };
export type DockSlideBounds = { min: number; max: number };
export type DraggableDockBounds = DockSlideBounds;

export const DEFAULT_DOCK_SLIDE_BOUNDS: DockSlideBounds = { min: -160, max: 160 };
export const DEFAULT_DOCK_BOUNDS: DraggableDockBounds = DEFAULT_DOCK_SLIDE_BOUNDS;
export const DOCK_EDGE_SNAP_RATIO = 0.2;
export const DOCK_DRAG_THRESHOLD_PX = 6;
export const DOCK_TAB_CLEARANCE = "4.25rem";
export const DOCK_EDGE_GUTTER = "0.65rem";
export const DOCK_HORIZONTAL_GUTTER_PX = 12;
export const DOCK_TAB_CLEARANCE_PX = 68;
export const DOCK_TOP_GUTTER_PX = 10;

const VALID_EDGES: DockEdge[] = ["top", "bottom", "left", "right"];

export function isDockEdge(value: unknown): value is DockEdge {
  return typeof value === "string" && (VALID_EDGES as string[]).includes(value);
}

export function isVerticalDockEdge(edge: DockEdge): boolean {
  return edge === "left" || edge === "right";
}

/** Expand/collapse must keep the snapped edge and slide. */
export function dockPlacementAfterSearchExpand(placement: DockPlacement): DockPlacement {
  return { edge: placement.edge, slide: placement.slide };
}

export function clampDockSlide(slide: number, bounds: DockSlideBounds = DEFAULT_DOCK_SLIDE_BOUNDS): number {
  return Math.max(bounds.min, Math.min(bounds.max, slide));
}

/** Keep the pill inside the screen gutters (phone tabs, status bar, side margins). */
export function clampDockSlideForViewport(
  edge: DockEdge,
  slide: number,
  vw: number,
  vh: number,
  bounds: DockSlideBounds = DEFAULT_DOCK_SLIDE_BOUNDS,
): number {
  const horizontalDockW = Math.min(24 * 16, Math.max(0, vw - 2 * DOCK_HORIZONTAL_GUTTER_PX));
  const verticalDockH = Math.min(
    22 * 16,
    Math.max(0, vh - DOCK_TAB_CLEARANCE_PX - DOCK_TOP_GUTTER_PX - 16),
  );
  const maxSlide =
    edge === "top" || edge === "bottom"
      ? Math.max(0, (vw - horizontalDockW) / 2 - DOCK_HORIZONTAL_GUTTER_PX)
      : Math.max(0, (vh - verticalDockH) / 2 - DOCK_TAB_CLEARANCE_PX / 2);
  const cap = Math.min(bounds.max, maxSlide);
  if (cap <= 0) return 0;
  return Math.max(-cap, Math.min(cap, slide));
}

export function clampDockPos(pos: DockPos, bounds: DraggableDockBounds = DEFAULT_DOCK_BOUNDS): DockPos {
  return { x: clampDockSlide(pos.x, bounds), y: clampDockSlide(pos.y, bounds) };
}

export function resolveSnapEdge(
  x: number,
  y: number,
  vw: number,
  vh: number,
  snapRatio = DOCK_EDGE_SNAP_RATIO,
): DockEdge {
  const zoneX = vw * snapRatio;
  const zoneY = vh * snapRatio;
  const candidates = [
    { edge: "top" as DockEdge, dist: y },
    { edge: "bottom" as DockEdge, dist: vh - y },
    { edge: "left" as DockEdge, dist: x },
    { edge: "right" as DockEdge, dist: vw - x },
  ];
  const inZone = candidates.filter((c) =>
    c.edge === "top" || c.edge === "bottom" ? c.dist <= zoneY : c.dist <= zoneX,
  );
  if (inZone.length > 0) {
    inZone.sort((a, b) => a.dist - b.dist);
    return inZone[0]!.edge;
  }
  candidates.sort((a, b) => a.dist - b.dist);
  return candidates[0]!.edge;
}

export function slideFromPointer(edge: DockEdge, x: number, y: number, vw: number, vh: number): number {
  return edge === "top" || edge === "bottom" ? x - vw / 2 : y - vh / 2;
}

export function readStoredDockPlacement(
  storageKey: string,
  bounds: DockSlideBounds = DEFAULT_DOCK_SLIDE_BOUNDS,
): DockPlacement {
  if (typeof window === "undefined") return { edge: "bottom", slide: 0 };
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return { edge: "bottom", slide: 0 };
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object" && "edge" in parsed) {
      const record = parsed as { edge?: unknown; slide?: unknown };
      if (isDockEdge(record.edge)) {
        return {
          edge: record.edge,
          slide: typeof record.slide === "number" ? clampDockSlide(record.slide, bounds) : 0,
        };
      }
    }
    if (parsed && typeof parsed === "object" && "x" in parsed) {
      const legacy = parsed as DockPos;
      if (typeof legacy.x === "number") return { edge: "bottom", slide: clampDockSlide(legacy.x, bounds) };
    }
  } catch {
    /* ignore */
  }
  return { edge: "bottom", slide: 0 };
}

export function readStoredDockPos(
  storageKey: string,
  bounds: DraggableDockBounds = DEFAULT_DOCK_BOUNDS,
): DockPos {
  const placement = readStoredDockPlacement(storageKey, bounds);
  return { x: placement.slide, y: 0 };
}

export function isDockDraggableViewport(disableAtMinWidth: number): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia(`(max-width: ${disableAtMinWidth - 1}px)`).matches;
}

export function buildDockPositionStyle({
  placement,
  edgeInset = DOCK_TAB_CLEARANCE,
  dragPoint,
  expanded = false,
}: {
  placement: DockPlacement;
  edgeInset?: string;
  dragPoint?: { x: number; y: number } | null;
  /** Search expand must not change edge anchors. Accepted only so callers can pass it. */
  expanded?: boolean;
}): CSSProperties {
  void expanded;
  if (dragPoint) {
    return {
      left: dragPoint.x,
      top: dragPoint.y,
      right: "auto",
      bottom: "auto",
      transform: "translate(-50%, -50%)",
    };
  }
  const { edge, slide } = placement;
  const base: CSSProperties = { left: "auto", right: "auto", top: "auto", bottom: "auto" };
  const sideTop = `calc((${DOCK_EDGE_GUTTER} + env(safe-area-inset-top, 0px) + 100dvh - ${edgeInset} - env(safe-area-inset-bottom, 0px)) / 2)`;
  if (edge === "bottom") {
    return {
      ...base,
      left: "50%",
      bottom: `calc(${edgeInset} + env(safe-area-inset-bottom, 0px))`,
      transform: `translateX(calc(-50% + ${slide}px))`,
    };
  }
  if (edge === "top") {
    return {
      ...base,
      left: "50%",
      top: `calc(${DOCK_EDGE_GUTTER} + env(safe-area-inset-top, 0px))`,
      transform: `translateX(calc(-50% + ${slide}px))`,
    };
  }
  if (edge === "left") {
    return {
      ...base,
      top: sideTop,
      left: `calc(${DOCK_EDGE_GUTTER} + env(safe-area-inset-left, 0px))`,
      transform: `translateY(calc(-50% + ${slide}px))`,
    };
  }
  return {
    ...base,
    top: sideTop,
    right: `calc(${DOCK_EDGE_GUTTER} + env(safe-area-inset-right, 0px))`,
    transform: `translateY(calc(-50% + ${slide}px))`,
  };
}
