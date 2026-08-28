import { describe, expect, it } from "vitest";

import {
  clampDockPos,
  DEFAULT_DOCK_BOUNDS,
  readStoredDockPos,
} from "@/lib/ui/draggable-dock-math";

describe("draggable dock math", () => {
  it("clamps offsets inside bounds", () => {
    expect(clampDockPos({ x: 0, y: 0 }, DEFAULT_DOCK_BOUNDS)).toEqual({ x: 0, y: 0 });
    expect(clampDockPos({ x: 200, y: -300 }, DEFAULT_DOCK_BOUNDS)).toEqual({ x: 160, y: -220 });
    expect(clampDockPos({ x: -200, y: 300 }, DEFAULT_DOCK_BOUNDS)).toEqual({ x: -160, y: 220 });
  });

  it("reads stored dock position from localStorage", () => {
    const key = "ii1-test-dock-pos";
    const storage = new Map<string, string>();
    const originalWindow = globalThis.window;

    const mockStorage = {
      getItem: (name: string) => storage.get(name) ?? null,
      setItem: (name: string, value: string) => {
        storage.set(name, value);
      },
      removeItem: (name: string) => {
        storage.delete(name);
      },
      clear: () => storage.clear(),
      key: () => null,
      length: 0,
    };

    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: { localStorage: mockStorage },
    });

    try {
      storage.set(key, JSON.stringify({ x: 42, y: -18 }));
      expect(readStoredDockPos(key)).toEqual({ x: 42, y: -18 });

      storage.set(key, JSON.stringify({ x: 999, y: -999 }));
      expect(readStoredDockPos(key)).toEqual({ x: 160, y: -220 });

      storage.set(key, "not-json");
      expect(readStoredDockPos(key)).toEqual({ x: 0, y: 0 });
    } finally {
      Object.defineProperty(globalThis, "window", {
        configurable: true,
        value: originalWindow,
      });
    }
  });
});
