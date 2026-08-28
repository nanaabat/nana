/** Tap vs drag and double-tap helpers for floating docks (Line, Search). */

/** Max ms between taps to count as a double-tap on mobile docks. */
export const DOCK_DOUBLE_TAP_MS = 320;

/** Ms after a drag ends where taps are ignored (release-over-button guard). */
export const DOCK_POST_DRAG_SUPPRESS_MS = 350;

export type DoubleTapState = {
  lastTapAt: number | null;
};

export function movementExceedsDragThreshold(
  dx: number,
  dy: number,
  thresholdPx: number,
): boolean {
  return Math.hypot(dx, dy) >= thresholdPx;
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
