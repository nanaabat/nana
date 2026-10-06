import { describe, expect, it } from "vitest";
import { PerspectiveCamera, Vector3 } from "three";
import {
  CHRONICLE_ORBIT_VIEW,
  applyChronicleOrbitView,
  chronicleOrbitViewPose,
  chronicleTrackballStep,
} from "@/lib/chronicle/chronicle-orbit-rig";

function screenAxes(camera: PerspectiveCamera) {
  const look = new Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  const up = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
  const right = new Vector3().crossVectors(look, up);
  return { look, up, right };
}

describe("Chronicle orbit rig", () => {
  it("keeps mesh darker than viewport ground for readable contrast", () => {
    const bg = parseInt(CHRONICLE_ORBIT_VIEW.bg.slice(1), 16);
    const mesh = parseInt(CHRONICLE_ORBIT_VIEW.mesh.slice(1), 16);
    expect(mesh).toBeLessThan(bg);
  });

  it("places standard views on Rhino and Blender axes, Z up", () => {
    const span = 10;
    const d = span * 1.45;
    const top = chronicleOrbitViewPose("top", span);
    const front = chronicleOrbitViewPose("front", span);
    const back = chronicleOrbitViewPose("back", span);
    const left = chronicleOrbitViewPose("left", span);
    const right = chronicleOrbitViewPose("right", span);
    const perspective = chronicleOrbitViewPose("perspective", span);

    expect(top.position).toEqual([0, 0, d]);
    expect(top.up).toEqual([0, 1, 0]);
    expect(front.position).toEqual([0, -d, 0]);
    expect(back.position).toEqual([0, d, 0]);
    expect(left.position).toEqual([-d, 0, 0]);
    expect(right.position).toEqual([d, 0, 0]);
    expect(front.up).toEqual([0, 0, 1]);
    expect(back.up).toEqual([0, 0, 1]);
    expect(left.up).toEqual([0, 0, 1]);
    expect(right.up).toEqual([0, 0, 1]);
    expect(perspective.position[0]).toBeGreaterThan(0);
    expect(perspective.position[1]).toBeLessThan(0);
    expect(perspective.position[2]).toBeGreaterThan(0);
    expect(perspective.up).toEqual([0, 0, 1]);

    const camera = new PerspectiveCamera();
    applyChronicleOrbitView(camera, span, "front");
    const frontAxes = screenAxes(camera);
    expect(frontAxes.look.y).toBeGreaterThan(0.99);
    expect(frontAxes.up.z).toBeGreaterThan(0.99);
    expect(frontAxes.right.x).toBeGreaterThan(0.99);

    applyChronicleOrbitView(camera, span, "top");
    const topAxes = screenAxes(camera);
    expect(topAxes.look.z).toBeLessThan(-0.99);
    expect(topAxes.up.y).toBeGreaterThan(0.99);
    expect(topAxes.right.x).toBeGreaterThan(0.99);

    applyChronicleOrbitView(camera, span, "right");
    const rightAxes = screenAxes(camera);
    expect(rightAxes.look.x).toBeLessThan(-0.99);
    expect(rightAxes.up.z).toBeGreaterThan(0.99);
    expect(rightAxes.right.y).toBeGreaterThan(0.99);

    applyChronicleOrbitView(camera, span, "left");
    const leftAxes = screenAxes(camera);
    expect(leftAxes.look.x).toBeGreaterThan(0.99);
    expect(leftAxes.up.z).toBeGreaterThan(0.99);
    expect(leftAxes.right.y).toBeLessThan(-0.99);
  });

  it("orbits continuously over the top instead of flipping", () => {
    const camera = new PerspectiveCamera();
    applyChronicleOrbitView(camera, 10, "top");
    const samples: number[] = [];
    for (let i = 0; i < 20; i++) {
      chronicleTrackballStep(camera, 0, 6, 0.02);
      samples.push(camera.position.clone().normalize().z);
      const up = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
      expect(up.length()).toBeGreaterThan(0.99);
      expect(Math.abs(up.dot(camera.position.clone().normalize()))).toBeLessThan(0.02);
    }
    for (let i = 1; i < samples.length; i++) {
      expect(Math.abs(samples[i]! - samples[i - 1]!)).toBeLessThan(0.25);
    }
    expect(samples[samples.length - 1]!).toBeLessThan(0);
  });

  it("drags right from the front by moving the camera toward +X", () => {
    const camera = new PerspectiveCamera();
    applyChronicleOrbitView(camera, 10, "front");
    chronicleTrackballStep(camera, 30, 0, 0.01);
    expect(camera.position.x).toBeLessThan(-1);
    expect(camera.position.y).toBeLessThan(0);
  });
});
