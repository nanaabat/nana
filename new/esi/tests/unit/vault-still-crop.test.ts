import { describe, expect, it } from "vitest";
import {
  VAULT_STILL_FRAME,
  clampTransform,
  coverScale,
  maxPanPx,
  sourceRectForCrop,
} from "@/lib/projects/vault-still-crop";

describe("vault-still-crop", () => {
  it("coverScale fills the portrait frame", () => {
    expect(coverScale(2000, 1000, VAULT_STILL_FRAME)).toBeCloseTo(1.44, 2);
    expect(coverScale(800, 2000, VAULT_STILL_FRAME)).toBeCloseTo(1.35, 2);
  });

  it("clamps pan so the frame stays covered", () => {
    const t = clampTransform(2000, 1000, VAULT_STILL_FRAME, {
      scale: 1,
      offsetX: 9,
      offsetY: -9,
    });
    expect(t.offsetX).toBeLessThanOrEqual(1);
    expect(t.offsetX).toBeGreaterThanOrEqual(-1);
    expect(t.offsetY).toBeLessThanOrEqual(1);
    expect(t.offsetY).toBeGreaterThanOrEqual(-1);
  });

  it("sourceRect stays inside the image", () => {
    const imageW = 1600;
    const imageH = 1200;
    const { sx, sy, sw, sh } = sourceRectForCrop(imageW, imageH, VAULT_STILL_FRAME, {
      scale: 1.4,
      offsetX: 0.5,
      offsetY: -0.3,
    });
    expect(sx).toBeGreaterThanOrEqual(0);
    expect(sy).toBeGreaterThanOrEqual(0);
    expect(sx + sw).toBeLessThanOrEqual(imageW + 0.01);
    expect(sy + sh).toBeLessThanOrEqual(imageH + 0.01);
    const max = maxPanPx(imageW, imageH, coverScale(imageW, imageH, VAULT_STILL_FRAME) * 1.4, VAULT_STILL_FRAME);
    expect(max.x).toBeGreaterThanOrEqual(0);
    expect(max.y).toBeGreaterThanOrEqual(0);
  });
});
