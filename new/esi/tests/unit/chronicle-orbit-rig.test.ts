import { describe, expect, it } from "vitest";
import { CHRONICLE_ORBIT_VIEW, chronicleOrbitViewPose } from "@/lib/chronicle/chronicle-orbit-rig";

describe("Chronicle orbit rig", () => {
  it("keeps mesh darker than viewport ground for readable contrast", () => {
    const bg = parseInt(CHRONICLE_ORBIT_VIEW.bg.slice(1), 16);
    const mesh = parseInt(CHRONICLE_ORBIT_VIEW.mesh.slice(1), 16);
    expect(mesh).toBeLessThan(bg);
  });

  it("places standard views on the world axes, Y up", () => {
    const span = 10;
    const top = chronicleOrbitViewPose("top", span);
    const front = chronicleOrbitViewPose("front", span);
    const back = chronicleOrbitViewPose("back", span);
    const right = chronicleOrbitViewPose("right", span);
    const perspective = chronicleOrbitViewPose("perspective", span);
    expect(top.position[1]).toBeGreaterThan(top.position[0]);
    expect(top.position[1]).toBeGreaterThan(Math.abs(top.position[2]));
    expect(front.position[2]).toBeGreaterThan(0);
    expect(back.position[2]).toBeLessThan(0);
    expect(right.position[0]).toBeGreaterThan(0);
    expect(perspective.position[0]).toBeGreaterThan(0);
    expect(perspective.position[1]).toBeGreaterThan(0);
    expect(perspective.position[2]).toBeGreaterThan(0);
    expect(front.up).toEqual([0, 1, 0]);
    expect(top.up).toEqual([0, 1, 0]);
    expect(top.position[2]).toBeGreaterThan(0);
  });
});
