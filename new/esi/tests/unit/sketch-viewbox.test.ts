import { describe, expect, it } from "vitest";
import {
  CAD_SKETCH_ORIGIN,
  CAR_BRANCH_BODY_D,
  CAR_BRANCH_GLASS_D,
  CAR_FRONT_WHEEL,
  CAR_REAR_WHEEL,
  CAR_SIDE_WHEEL_RX,
  CAR_SIDE_WHEEL_RY,
  SKETCH_VIEWBOX,
} from "@/lib/landing/car-side-profile";

/** Path extremes of CAR_BODY_D in local sketch units. */
const BODY = { minX: 84, maxX: 762, minY: 52, maxY: 204 };

function world(x: number, y: number) {
  return { x: x + CAD_SKETCH_ORIGIN.x, y: y + CAD_SKETCH_ORIGIN.y };
}

describe("sketch viewBox", () => {
  it("contains the full side profile on the shared frame", () => {
    const right = SKETCH_VIEWBOX.x + SKETCH_VIEWBOX.w;
    const bottom = SKETCH_VIEWBOX.y + SKETCH_VIEWBOX.h;
    const points = [
      world(BODY.minX, BODY.maxY),
      world(BODY.maxX, BODY.minY),
      world(518, BODY.minY),
      world(CAR_REAR_WHEEL.x - CAR_SIDE_WHEEL_RX, CAR_REAR_WHEEL.y + CAR_SIDE_WHEEL_RY),
      world(CAR_FRONT_WHEEL.x + CAR_SIDE_WHEEL_RX, CAR_FRONT_WHEEL.y + CAR_SIDE_WHEEL_RY),
    ];

    for (const point of points) {
      expect(point.x).toBeGreaterThan(SKETCH_VIEWBOX.x + 8);
      expect(point.x).toBeLessThan(right - 8);
      expect(point.y).toBeGreaterThan(SKETCH_VIEWBOX.y + 8);
      expect(point.y).toBeLessThan(bottom - 8);
    }
  });

  it("keeps the branch body and glass inside the same frame", () => {
    const right = SKETCH_VIEWBOX.x + SKETCH_VIEWBOX.w;
    const bottom = SKETCH_VIEWBOX.y + SKETCH_VIEWBOX.h;
    for (const d of [CAR_BRANCH_BODY_D, CAR_BRANCH_GLASS_D]) {
      const nums = (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
      expect(nums.length % 2).toBe(0);
      for (let i = 0; i < nums.length; i += 2) {
        const p = world(nums[i], nums[i + 1]);
        expect(p.x).toBeGreaterThan(SKETCH_VIEWBOX.x + 8);
        expect(p.x).toBeLessThan(right - 8);
        expect(p.y).toBeGreaterThan(SKETCH_VIEWBOX.y + 8);
        expect(p.y).toBeLessThan(bottom - 8);
      }
    }
  });

  it("keeps margins tight so the coupe fills the frame", () => {
    const tail = world(BODY.minX, BODY.maxY);
    const nose = world(BODY.maxX, BODY.minY);
    const roof = world(518, BODY.minY);
    const tyre = world(CAR_FRONT_WHEEL.x, CAR_FRONT_WHEEL.y + CAR_SIDE_WHEEL_RY);
    expect(tail.x - SKETCH_VIEWBOX.x).toBeLessThan(16);
    expect(SKETCH_VIEWBOX.x + SKETCH_VIEWBOX.w - nose.x).toBeLessThan(16);
    expect(roof.y - SKETCH_VIEWBOX.y).toBeLessThan(16);
    expect(SKETCH_VIEWBOX.y + SKETCH_VIEWBOX.h - tyre.y).toBeLessThan(16);
  });
});
