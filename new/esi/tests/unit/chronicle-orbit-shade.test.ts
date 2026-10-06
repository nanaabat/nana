import { describe, expect, it } from "vitest";
import { BoxGeometry, BufferAttribute, BufferGeometry, DirectionalLight, EdgesGeometry } from "three";
import {
  CHRONICLE_CREASE_DEGREES,
  CHRONICLE_EDGE,
  armChronicleKeyShadow,
  chronicleContactGround,
  chronicleHemisphere,
} from "@/lib/chronicle/chronicle-orbit-shade";
import { CHRONICLE_ORBIT_VIEW } from "@/lib/chronicle/chronicle-orbit-rig";

describe("Chronicle shaded frame", () => {
  it("draws sharp corners and skips a flat tessellation diagonal", () => {
    const box = new EdgesGeometry(new BoxGeometry(1, 1, 1), CHRONICLE_CREASE_DEGREES);
    expect(box.getAttribute("position").count).toBe(24);

    const flat = new BufferGeometry();
    flat.setAttribute(
      "position",
      new BufferAttribute(
        new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]),
        3,
      ),
    );
    flat.setIndex([0, 1, 2, 0, 2, 3]);
    const edges = new EdgesGeometry(flat, CHRONICLE_CREASE_DEGREES);
    expect(edges.getAttribute("position").count).toBe(8);
  });

  it("keeps the edge darker than the shaded surface", () => {
    const mesh = parseInt(CHRONICLE_ORBIT_VIEW.mesh.slice(1), 16);
    const edge = parseInt(CHRONICLE_EDGE.slice(1), 16);
    expect(edge).toBeLessThan(mesh);
  });

  it("puts the sky on +Z and casts from the key light", () => {
    const hemi = chronicleHemisphere(0.5);
    expect(hemi.position.z).toBe(1);
    expect(hemi.position.y).toBe(0);

    const key = new DirectionalLight("#ffffff", 1);
    armChronicleKeyShadow(key, 10);
    expect(key.castShadow).toBe(true);
    expect(key.shadow.camera.top).toBe(20);
    expect(key.shadow.camera.bottom).toBe(-20);

    const ground = chronicleContactGround(10, -4);
    expect(ground.position.z).toBe(-4);
    expect(ground.receiveShadow).toBe(true);
    expect(ground.castShadow).toBe(false);
  });
});
