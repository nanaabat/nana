import { describe, expect, it } from "vitest";

import {
  DOCK_DOUBLE_TAP_MS,
  DOCK_POST_DRAG_SUPPRESS_MS,
  evaluateDoubleTap,
  movementExceedsDragThreshold,
  postDragSuppressUntilMs,
  shouldSuppressDockTap,
} from "@/lib/ui/dock-gesture";

describe("dock gesture math", () => {
  it("detects movement past the drag threshold", () => {
    expect(movementExceedsDragThreshold(0, 0, 6)).toBe(false);
    expect(movementExceedsDragThreshold(5, 0, 6)).toBe(false);
    expect(movementExceedsDragThreshold(6, 0, 6)).toBe(true);
    expect(movementExceedsDragThreshold(3, 5.2, 6)).toBe(true);
  });

  it("recognizes double-tap within the interval", () => {
    const first = evaluateDoubleTap({ lastTapAt: null }, 1000);
    expect(first.isDoubleTap).toBe(false);
    expect(first.next.lastTapAt).toBe(1000);

    const second = evaluateDoubleTap(first.next, 1000 + DOCK_DOUBLE_TAP_MS);
    expect(second.isDoubleTap).toBe(true);
    expect(second.next.lastTapAt).toBeNull();
  });

  it("resets double-tap after the interval", () => {
    const first = evaluateDoubleTap({ lastTapAt: null }, 1000);
    const late = evaluateDoubleTap(first.next, 1000 + DOCK_DOUBLE_TAP_MS + 1);
    expect(late.isDoubleTap).toBe(false);
    expect(late.next.lastTapAt).toBe(1000 + DOCK_DOUBLE_TAP_MS + 1);
  });

  it("suppresses taps after drag gestures and during post-drag cooldown", () => {
    const now = 5000;
    expect(
      shouldSuppressDockTap({
        wasGestureDrag: true,
        dockDragging: false,
        postDragSuppressUntil: null,
        nowMs: now,
      }),
    ).toBe(true);

    expect(
      shouldSuppressDockTap({
        wasGestureDrag: false,
        dockDragging: true,
        postDragSuppressUntil: null,
        nowMs: now,
      }),
    ).toBe(true);

    const until = postDragSuppressUntilMs(now);
    expect(until - now).toBe(DOCK_POST_DRAG_SUPPRESS_MS);

    expect(
      shouldSuppressDockTap({
        wasGestureDrag: false,
        dockDragging: false,
        postDragSuppressUntil: until,
        nowMs: now + 100,
      }),
    ).toBe(true);

    expect(
      shouldSuppressDockTap({
        wasGestureDrag: false,
        dockDragging: false,
        postDragSuppressUntil: until,
        nowMs: until,
      }),
    ).toBe(false);
  });
});
