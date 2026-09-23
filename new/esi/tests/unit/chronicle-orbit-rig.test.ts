import { describe, expect, it } from "vitest";
import { CHRONICLE_ORBIT_VIEW } from "@/lib/chronicle/chronicle-orbit-rig";

describe("Chronicle orbit rig", () => {
  it("keeps mesh darker than viewport ground for readable contrast", () => {
    const bg = parseInt(CHRONICLE_ORBIT_VIEW.bg.slice(1), 16);
    const mesh = parseInt(CHRONICLE_ORBIT_VIEW.mesh.slice(1), 16);
    expect(mesh).toBeLessThan(bg);
  });
});
