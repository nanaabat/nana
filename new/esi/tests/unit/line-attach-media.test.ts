import { describe, expect, it } from "vitest";
import {
  II1_LINE_ATTACH_MAX_ITEMS,
  II1_LINE_ATTACH_MAX_VIDEO_BYTES,
  inferLineAttachKind,
  isLineMediaUrl,
  joinLineBodyMedia,
  splitLineBodyMedia,
  validateLineAttachFile,
} from "@/lib/ii1/line-attach-media";
import { assertLineBody } from "@/lib/ii1/shipped-lines";
import { mainProfileHref, lineProfileHref } from "@/lib/ii1/line-profile";

describe("line attach media limits", () => {
  it("detects moments media proxy URLs", () => {
    expect(
      isLineMediaUrl(
        "/api/moments/media?path=s3m%3Ad162642e-a584-4580-b803-abb3c7260d9d%2Fline-attach%2Fx.jpg",
      ),
    ).toBe(true);
    expect(isLineMediaUrl("hello /api/moments/media?path=x")).toBe(false);
  });

  it("splits caption from trailing media URLs so composer never shows raw URL as body", () => {
    const url =
      "/api/moments/media?path=s3m%3Ad162642e-a584-4580-b803-abb3c7260d9d%2Fline-attach%2FD537277A.jpg";
    const split = splitLineBodyMedia(`Dood just dropped!\n${url}`);
    expect(split.text).toBe("Dood just dropped!");
    expect(split.media).toEqual([{ url, kind: "image" }]);
  });

  it("joins caption + up to 5 media URLs", () => {
    const media = [
      { url: "/api/moments/media?path=a.jpg", kind: "image" as const },
      { url: "/api/moments/media?path=b.jpg", kind: "image" as const },
      { url: "/api/moments/media?path=c.jpg", kind: "image" as const },
      { url: "/api/moments/media?path=d.jpg", kind: "image" as const },
      { url: "/api/moments/media?path=e.mp4", kind: "video" as const },
    ];
    const body = joinLineBodyMedia("hi", media);
    expect(body.split("\n")).toHaveLength(6);
    expect(splitLineBodyMedia(body).media).toHaveLength(5);
  });

  it("rejects a 6th attachment and a second video", () => {
    const five = Array.from({ length: II1_LINE_ATTACH_MAX_ITEMS }, (_, i) => ({
      url: `/api/moments/media?path=${i}.jpg`,
      kind: "image" as const,
    }));
    const img = new File([new Uint8Array(8)], "x.png", { type: "image/png" });
    expect(validateLineAttachFile(img, five).ok).toBe(false);

    const withVideo = [{ url: "/api/moments/media?path=v.mp4", kind: "video" as const }];
    const vid = new File([new Uint8Array(8)], "y.mp4", { type: "video/mp4" });
    expect(validateLineAttachFile(vid, withVideo).ok).toBe(false);
  });

  it("enforces video size ceiling", () => {
    const huge = new File([new Uint8Array(II1_LINE_ATTACH_MAX_VIDEO_BYTES + 1)], "big.mp4", {
      type: "video/mp4",
    });
    expect(validateLineAttachFile(huge, []).ok).toBe(false);
  });

  it("infers video kind from mime", () => {
    expect(inferLineAttachKind("x", "video/mp4")).toBe("video");
    expect(inferLineAttachKind("x.jpg", "image/jpeg")).toBe("image");
  });

  it("allows media-only Line bodies without counting URL length against 280", () => {
    const url =
      "/api/moments/media?path=s3m%3Ad162642e-a584-4580-b803-abb3c7260d9d%2Fline-attach%2F" +
      "very-long-name-that-would-blow-a-naive-280-limit-if-counted-as-caption.jpg";
    expect(assertLineBody(url)).toBe(url);
    expect(assertLineBody(`ok\n${url}`).startsWith("ok\n")).toBe(true);
  });

  it("ships caption + 5 realistic media URLs under storage max", () => {
    const media = Array.from({ length: II1_LINE_ATTACH_MAX_ITEMS }, (_, i) => ({
      url:
        `/api/moments/media?path=s3m%3Ad162642e-a584-4580-b803-abb3c7260d9d%2Fline-attach%2F` +
        `shoe-${i}-D537277A-very-long-object-key.jpg`,
      kind: "image" as const,
    }));
    const body = joinLineBodyMedia("Shoes are it!", media);
    expect(body.length).toBeGreaterThan(280);
    expect(assertLineBody(body)).toBe(body);
  });
});

describe("profile href surfaces", () => {
  it("routes Line ladder to Line profile and main ladder to /u", () => {
    expect(lineProfileHref("turkson")).toBe("/explore/line?surface=yours&handle=turkson");
    expect(mainProfileHref("turkson")).toBe("/u/turkson");
    expect(mainProfileHref("@turkson")).toBe("/u/turkson");
  });
});
