import { describe, expect, it } from "vitest";

import {
  clampDockSlide,
  readStoredDockPlacement,
  resolveSnapEdge,
  slideFromPointer,
} from "@/lib/ui/draggable-dock-math";

describe("draggable dock math", () => {
  it("clamps slide offsets inside bounds", () => {
    expect(clampDockSlide(0)).toEqual(0);
    expect(clampDockSlide(200)).toEqual(160);
    expect(clampDockSlide(-200)).toEqual(-160);
  });

  it("resolves snap edge from pointer position", () => {
    expect(resolveSnapEdge(200, 20, 400, 800)).toBe("top");
    expect(resolveSnapEdge(200, 780, 400, 800)).toBe("bottom");
    expect(resolveSnapEdge(20, 400, 400, 800)).toBe("left");
    expect(resolveSnapEdge(380, 400, 400, 800)).toBe("right");
  });

  it("maps pointer to slide along the snapped edge", () => {
    expect(slideFromPointer("bottom", 220, 700, 400, 800)).toBe(20);
    expect(slideFromPointer("left", 20, 420, 400, 800)).toBe(20);
  });

  it("reads stored dock placement from localStorage", () => {
    const key = "ii1-test-dock-pos";
    const storage = new Map<string, string>();
    const originalWindow = globalThis.window;
    const mockStorage = {
      getItem: (name: string) => storage.get(name) ?? null,
      setItem: (name: string, value: string) => storage.set(name, value),
      removeItem: (name: string) => storage.delete(name),
      clear: () => storage.clear(),
      key: () => null,
      length: 0,
    };
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: { localStorage: mockStorage },
    });
    try {
      storage.set(key, JSON.stringify({ edge: "left", slide: 24 }));
      expect(readStoredDockPlacement(key)).toEqual({ edge: "left", slide: 24 });
      storage.set(key, JSON.stringify({ x: 42, y: -18 }));
      expect(readStoredDockPlacement(key)).toEqual({ edge: "bottom", slide: 42 });
    } finally {
      Object.defineProperty(globalThis, "window", { configurable: true, value: originalWindow });
    }
  });
});
