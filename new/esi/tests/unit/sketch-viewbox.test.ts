import { describe, expect, it } from "vitest";
import {
  CAD_SKETCH_ORIGIN,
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
});
