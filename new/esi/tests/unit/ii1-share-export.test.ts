import { describe, expect, it } from "vitest";
import {
  ii1FocalCoverRect,
  ii1ShareExportSize,
  isIi1PhoneSaveSurface,
  pickIi1ShareAssetUrl,
} from "@/lib/media/ii1-share-export";

describe("ii1 share export", () => {
  it("picks the active process/playstrip moment, not always index 0", () => {
    expect(
      pickIi1ShareAssetUrl({
        mode: "process",
        mediaUrl: "cover.jpg",
        processUrls: ["a.jpg", "b.jpg", "c.jpg"],
        activeProcessIndex: 2,
      }),
    ).toBe("c.jpg");

    expect(
      pickIi1ShareAssetUrl({
        mode: "playstrip",
        slideUrls: ["s0.jpg", "s1.jpg"],
        activeSlideIndex: 1,
      }),
    ).toBe("s1.jpg");

    expect(
      pickIi1ShareAssetUrl({
        mode: "post",
        mediaUrl: "moment-7.jpg",
        processUrls: ["a.jpg", "b.jpg"],
        activeProcessIndex: 0,
      }),
    ).toBe("moment-7.jpg");
  });

  it("sizes landscape wider than tall", () => {
    const size = ii1ShareExportSize("landscape");
    expect(size.width).toBeGreaterThan(size.height);
    expect(size.width / size.height).toBeCloseTo(16 / 9, 2);
  });

  it("keeps default focal centered cover without zoom", () => {
    const rect = ii1FocalCoverRect(2000, 1000, 1600, 900, { x: 50, y: 50, zoom: 1 });
    expect(rect.dw).toBeCloseTo(1800, 0);
    expect(rect.dh).toBeCloseTo(900, 0);
    expect(rect.dx).toBeCloseTo(-100, 0);
    expect(rect.dy).toBeCloseTo(0, 0);
  });

  it("pans with look 1 object-position", () => {
    const center = ii1FocalCoverRect(2000, 1000, 1600, 900, { x: 50, y: 50, zoom: 1 });
    const left = ii1FocalCoverRect(2000, 1000, 1600, 900, { x: 0, y: 50, zoom: 1 });
    expect(left.dx).toBeGreaterThan(center.dx);
  });

  it("zooms from frame center", () => {
    const z1 = ii1FocalCoverRect(1000, 1000, 500, 500, { x: 50, y: 50, zoom: 1 });
    const z2 = ii1FocalCoverRect(1000, 1000, 500, 500, { x: 50, y: 50, zoom: 2 });
    expect(z2.dw).toBeCloseTo(z1.dw * 2, 0);
    expect(z2.dx).toBeLessThan(z1.dx);
  });

  it("treats iOS, Android, phone chrome path, and narrow viewport as Photos surface", () => {
    expect(isIi1PhoneSaveSurface({ userAgent: "iPhone", width: 1400, pathname: "/explore" })).toBe(
      true,
    );
    expect(
      isIi1PhoneSaveSurface({
        userAgent: "Mozilla/5.0 (Linux; Android 14)",
        width: 1400,
        pathname: "/explore",
      }),
    ).toBe(true);
    expect(
      isIi1PhoneSaveSurface({
        userAgent: "Mozilla/5.0 (Macintosh)",
        width: 1280,
        pathname: "/explore/phone",
      }),
    ).toBe(true);
    expect(
      isIi1PhoneSaveSurface({
        userAgent: "Mozilla/5.0 (Macintosh)",
        width: 390,
        pathname: "/explore",
      }),
    ).toBe(true);
    expect(
      isIi1PhoneSaveSurface({
        userAgent: "Mozilla/5.0 (Macintosh)",
        width: 1280,
        pathname: "/explore",
      }),
    ).toBe(false);
  });
});
