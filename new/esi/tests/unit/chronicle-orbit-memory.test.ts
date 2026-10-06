import { beforeEach, describe, expect, it } from "vitest";
import * as THREE from "three";
import { chronicleMeshBounds } from "@/lib/chronicle/chronicle-mesh-cache";
import {
  chronicleOrbitScope,
  chronicleRefsBox,
  growChronicleOrbitFrame,
  readChronicleOrbitPose,
  rememberChronicleOrbitPose,
  resetChronicleOrbitMemory,
  type ChronicleMeshBounds,
} from "@/lib/chronicle/chronicle-orbit-memory";

const box = (min: [number, number, number], max: [number, number, number]) =>
  new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max));

describe("chronicle orbit memory", () => {
  beforeEach(() => resetChronicleOrbitMemory());

  it("scopes by project and sheet, case-insensitive", () => {
    expect(chronicleOrbitScope("p1", " Plan.3dm ")).toBe("p1:plan.3dm");
    expect(chronicleOrbitScope("p1", null)).toBe("p1:");
  });

  it("grows the frame so a smaller moment keeps the earlier center and span", () => {
    const scope = chronicleOrbitScope("p1", "a.3dm");
    const big = growChronicleOrbitFrame(scope, box([0, 0, 0], [10, 10, 10]));
    const small = growChronicleOrbitFrame(scope, box([1, 1, 1], [2, 2, 2]));
    expect(small.equals(big)).toBe(true);
    const grown = growChronicleOrbitFrame(scope, box([-5, 0, 0], [1, 1, 1]));
    expect(grown.min.x).toBe(-5);
    expect(grown.max.x).toBe(10);
  });

  it("keeps sheets separate and frames alone without a scope", () => {
    growChronicleOrbitFrame("p1:a", box([0, 0, 0], [10, 10, 10]));
    const other = growChronicleOrbitFrame("p1:b", box([0, 0, 0], [1, 1, 1]));
    expect(other.max.x).toBe(1);
    const lone = growChronicleOrbitFrame(null, box([0, 0, 0], [2, 2, 2]));
    expect(lone.max.x).toBe(2);
  });

  it("has no pose until the camera is moved, then shares it", () => {
    const scope = chronicleOrbitScope("p1", "a.3dm");
    expect(readChronicleOrbitPose(scope)).toBeNull();
    const pose = { direction: [1, 0, 0], up: [0, 0, 1], distanceFactor: 2 } as never;
    rememberChronicleOrbitPose(scope, pose);
    expect(readChronicleOrbitPose(scope)).toBe(pose);
    rememberChronicleOrbitPose(null, pose);
    expect(readChronicleOrbitPose(null)).toBeNull();
  });

  it("unions placed pieces with their column-major matrices", () => {
    const bounds: Record<string, ChronicleMeshBounds> = {
      "/mesh/a": { min: [0, 0, 0], max: [1, 1, 1] },
    };
    const shift = new THREE.Matrix4().makeTranslation(10, 0, 0).toArray();
    const out = chronicleRefsBox(
      [{ url: "/mesh/a" }, { url: "/mesh/a", matrix: shift }, { url: "/mesh/missing" }],
      (url) => bounds[url] ?? null,
    );
    expect(out?.min.x).toBe(0);
    expect(out?.max.x).toBe(11);
    expect(chronicleRefsBox([{ url: "/mesh/missing" }], () => null)).toBeNull();
  });

  it("measures mesh bounds from positions", () => {
    const bounds = chronicleMeshBounds(new Float32Array([0, -2, 3, 4, 5, -6]));
    expect(bounds.min).toEqual([0, -2, -6]);
    expect(bounds.max).toEqual([4, 5, 3]);
  });
});
