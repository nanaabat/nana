import { describe, expect, it } from "vitest";
import { searchGestureAxis, verticalWheelDelta } from "@/lib/ii1/search-cross-scroll";

describe("search cross dual-axis scroll helpers", () => {
  it("picks dominant gesture axis with slop", () => {
    expect(searchGestureAxis(2, 2)).toBeNull();
    expect(searchGestureAxis(20, 4)).toBe("x");
    expect(searchGestureAxis(4, 20)).toBe("y");
  });

  it("forwards only dominant vertical wheel deltas", () => {
    expect(verticalWheelDelta({ deltaX: 0, deltaY: 40 })).toBe(40);
    expect(verticalWheelDelta({ deltaX: 50, deltaY: 10 })).toBeNull();
    expect(verticalWheelDelta({ deltaX: 0, deltaY: 2, deltaMode: 1 })).toBe(32);
    expect(verticalWheelDelta({ deltaX: 0, deltaY: 10, ctrlKey: true })).toBeNull();
  });
});
