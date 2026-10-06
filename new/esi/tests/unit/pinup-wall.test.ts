import { describe, expect, it } from "vitest";
import { craftFromSheetKey, craftLabel } from "@/lib/projects/studio-craft";
import {
  clampPinupWords,
  inviteeSeesPinupHistory,
  parsePinupTrace,
  pinupHistory,
  pinupPortions,
  pinupTraceBody,
  pinupTraceOverlay,
} from "@/lib/projects/pinup-wall";

describe("pinup wall traces", () => {
  it("gives each desk the portions they pin on", () => {
    expect(pinupPortions("architect").map((p) => p.label)).toEqual(["Mass", "Street", "Height"]);
    expect(pinupPortions("fashion").map((p) => p.id)).toEqual(["form", "cloth", "order"]);
    expect(pinupPortions("engineer_cad").map((p) => p.label)).toEqual(["Load", "Clash", "Joint"]);
    expect(pinupPortions("industrial").map((p) => p.label)).toEqual(["Station", "Cycle", "Flow"]);
    expect(craftLabel(craftFromSheetKey("cell-layout.dxf"))).toBe("Industrial");
  });

  it("keeps a comment to three words or none", () => {
    expect(clampPinupWords("raise the hem line please")).toBe("raise the hem");
    expect(clampPinupWords("   ")).toBe("");
    expect(pinupTraceBody("")).toBe("·");
    expect(pinupTraceBody("street wall")).toBe("street wall");
  });

  it("stores a timed pinup trace an invitee can read back", () => {
    const overlay = pinupTraceOverlay({
      pinupId: "p1",
      sheetKey: "chinatown-massing.3dm",
      portion: "street",
      pieceKind: "seal",
      recordId: "st-9",
      label: "Canopy entry seal",
      comment: "hold street wall now",
      strokes: [[{ x: 0.1, y: 0.2 }, { x: 0.4, y: 0.5 }]],
    });
    const mark = parsePinupTrace({
      id: "t1",
      createdAt: "2026-10-03T12:00:00.000Z",
      body: "hold street wall",
      overlay,
    });
    expect(mark?.pieceKind).toBe("seal");
    expect(mark?.comment).toBe("hold street wall");
    expect(mark?.strokes[0]).toHaveLength(2);
    const older = parsePinupTrace({
      id: "t0",
      createdAt: "2026-10-03T11:00:00.000Z",
      body: "·",
      overlay: pinupTraceOverlay({
        sheetKey: "chinatown-massing.3dm",
        portion: "mass",
        pieceKind: "moment",
        recordId: "st-1",
        label: "Mass",
      }),
    });
    expect(older?.comment).toBe("");
    expect(pinupHistory([mark!, older!]).map((m) => m.id)).toEqual(["t0", "t1"]);
    expect(inviteeSeesPinupHistory("viewer")).toBe(true);
    expect(inviteeSeesPinupHistory("contributor")).toBe(true);
    expect(inviteeSeesPinupHistory("none")).toBe(false);
    expect(inviteeSeesPinupHistory(null)).toBe(true);
  });
});
