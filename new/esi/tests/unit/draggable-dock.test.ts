import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  buildDockPositionStyle,
  clampDockSlide,
  clampDockSlideForViewport,
  dockPlacementAfterSearchExpand,
  isVerticalDockEdge,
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

  it("snaps only to the four screen edges", () => {
    const edges = new Set(
      [
        resolveSnapEdge(200, 0, 400, 800),
        resolveSnapEdge(200, 800, 400, 800),
        resolveSnapEdge(0, 400, 400, 800),
        resolveSnapEdge(400, 400, 400, 800),
        resolveSnapEdge(200, 400, 400, 800),
        resolveSnapEdge(50, 50, 400, 800),
      ].map(String),
    );
    for (const edge of edges) {
      expect(["top", "bottom", "left", "right"]).toContain(edge);
    }
    expect(isVerticalDockEdge("left")).toBe(true);
    expect(isVerticalDockEdge("right")).toBe(true);
    expect(isVerticalDockEdge("top")).toBe(false);
    expect(isVerticalDockEdge("bottom")).toBe(false);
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

  it("does not use centered left 50% translateX on left or right edges", () => {
    const left = buildDockPositionStyle({ placement: { edge: "left", slide: 12 } });
    const right = buildDockPositionStyle({ placement: { edge: "right", slide: -8 } });
    expect(left.left).not.toBe("50%");
    expect(String(left.transform)).toContain("translateY");
    expect(String(left.transform)).not.toContain("translateX");
    expect(right.right).toBeDefined();
    expect(right.left).toBe("auto");
    expect(String(right.transform)).toContain("translateY");
  });

  it("keeps the same edge anchors when search expands", () => {
    const placement = { edge: "right" as const, slide: 18 };
    expect(dockPlacementAfterSearchExpand(placement)).toEqual(placement);
    const collapsed = buildDockPositionStyle({ placement, expanded: false });
    const expanded = buildDockPositionStyle({ placement, expanded: true });
    expect(expanded.left).toEqual(collapsed.left);
    expect(expanded.right).toEqual(collapsed.right);
    expect(expanded.top).toEqual(collapsed.top);
    expect(expanded.bottom).toEqual(collapsed.bottom);
    expect(expanded.transform).toEqual(collapsed.transform);
  });

  it("clamps slide so a phone-width dock does not bleed into side margins", () => {
    expect(clampDockSlideForViewport("bottom", 80, 390, 844)).toBe(0);
    expect(clampDockSlideForViewport("top", -40, 390, 844)).toBe(0);
  });
});

describe("dock layout CSS", () => {
  const css = readFileSync(join(process.cwd(), "app/ii1-feed.css"), "utf8");

  it("does not reset left or transform on search expand", () => {
    const expandBlock = css.slice(
      css.indexOf(".ii1-search-dock.is-horizontal.is-expanded"),
      css.indexOf(".ii1-search-dock.is-vertical {"),
    );
    expect(expandBlock).not.toMatch(/\bleft\s*:/);
    expect(expandBlock).not.toMatch(/\btransform\s*:/);
  });

  it("anchors left/right edges without a global left 50% transform fight", () => {
    const searchStart = css.indexOf(".ii1-search-dock {");
    const searchEdge = css.indexOf(".ii1-search-dock.is-edge-bottom");
    const searchBase = css.slice(searchStart, searchEdge);
    expect(searchBase).not.toMatch(/\bleft\s*:/);
    expect(searchBase).not.toMatch(/\btransform\s*:/);

    const lineStart = css.indexOf(".ii1-line-dock {");
    const lineEdge = css.indexOf(".ii1-line-dock.is-edge-bottom");
    const lineBase = css.slice(lineStart, lineEdge);
    expect(lineBase).not.toMatch(/\bleft\s*:/);
    expect(lineBase).not.toMatch(/\btransform\s*:/);
    expect(css).toContain(".ii1-search-dock.is-edge-left");
    expect(css).toContain(".ii1-line-dock.is-edge-left");
    expect(css).toContain(".ii1-line-dock--locked");
    expect(css).toContain(".ii1-search-dock--locked");
  });

  it("stacks left and right docks vertically", () => {
    expect(css).toContain(".ii1-line-dock.is-vertical");
    expect(css).toContain(".ii1-search-dock.is-vertical");
    expect(css).toMatch(/\.ii1-line-dock\.is-vertical\s*\{[^}]*flex-direction:\s*column/);
  });
});
