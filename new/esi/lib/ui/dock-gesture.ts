/** Tap vs drag and double-tap helpers for floating docks (Line, Search). */

/** Max ms between taps to count as a double-tap on mobile docks. */
export const DOCK_DOUBLE_TAP_MS = 320;

/** Ms after a drag ends where taps are ignored (release-over-button guard). */
export const DOCK_POST_DRAG_SUPPRESS_MS = 350;

/** Touch must use this many contacts before the dock repositions. */
export const DOCK_TOUCH_MOVE_POINTERS = 2;

export type DoubleTapState = {
  lastTapAt: number | null;
};

export type DockPointerSample = { x: number; y: number };

export function movementExceedsDragThreshold(
  dx: number,
  dy: number,
  thresholdPx: number,
): boolean {
  return Math.hypot(dx, dy) >= thresholdPx;
}

export function dockMovePointerRequirement(pointerType: string): number {
  return pointerType === "mouse" ? 1 : DOCK_TOUCH_MOVE_POINTERS;
}

/** One-finger touch never starts a reposition. Mouse can click-drag. Unknown/empty pointer types follow touch. */
export function shouldBeginDockReposition(input: {
  pointerType: string;
  activePointerCount: number;
}): boolean {
  if (input.activePointerCount < 1) return false;
  return input.activePointerCount >= dockMovePointerRequirement(input.pointerType);
}

/** Two-finger touch starts as soon as the second contact lands. Mouse waits for a move threshold. */
export function shouldStartDockRepositionImmediately(input: {
  pointerType: string;
  activePointerCount: number;
}): boolean {
  return input.pointerType !== "mouse" && shouldBeginDockReposition(input);
}

export function midpointOfPointers(
  points: Iterable<DockPointerSample>,
): DockPointerSample | null {
  let x = 0;
  let y = 0;
  let n = 0;
  for (const point of points) {
    x += point.x;
    y += point.y;
    n += 1;
  }
  if (n === 0) return null;
  return { x: x / n, y: y / n };
}

export function evaluateDoubleTap(
  state: DoubleTapState,
  nowMs: number,
  intervalMs: number = DOCK_DOUBLE_TAP_MS,
): { isDoubleTap: boolean; next: DoubleTapState } {
  if (state.lastTapAt != null && nowMs - state.lastTapAt <= intervalMs) {
    return { isDoubleTap: true, next: { lastTapAt: null } };
  }
  return { isDoubleTap: false, next: { lastTapAt: nowMs } };
}

export function postDragSuppressUntilMs(
  nowMs: number,
  durationMs: number = DOCK_POST_DRAG_SUPPRESS_MS,
): number {
  return nowMs + durationMs;
}

export type DockTapSuppressInput = {
  /** Pointer gesture on the dock chrome exceeded the drag threshold. */
  wasGestureDrag: boolean;
  /** Dock is actively being dragged. */
  dockDragging: boolean;
  /** Timestamp (ms) until which taps should be ignored after a drag. */
  postDragSuppressUntil: number | null;
  nowMs: number;
};

export function shouldSuppressDockTap(input: DockTapSuppressInput): boolean {
  if (input.wasGestureDrag || input.dockDragging) return true;
  if (
    input.postDragSuppressUntil != null &&
    input.nowMs < input.postDragSuppressUntil
  ) {
    return true;
  }
  return false;
}
