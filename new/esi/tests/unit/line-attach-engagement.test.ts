import { describe, expect, it } from "vitest";
import { softRailCount } from "@/lib/social/ii1-engagement-rail";
import { encodeIi1S3MediaRef, isIi1S3MediaRef } from "@/lib/media/ii1-s3-media-ref";
import { encodeMomentMediaRef } from "@/lib/media/moment-media-ref";

/** Mirrors line-media route URL builder for Line attach. */
function lineAttachMediaUrl(mediaRef: string): string {
  return `/api/moments/media?path=${encodeURIComponent(mediaRef)}`;
}

describe("Line attach media URL", () => {
  it("encodes S3 refs so moments/media can resolve without Supabase DNS", () => {
    const key = "user-1/line-attach/photo.jpg";
    const ref = encodeIi1S3MediaRef(key);
    expect(isIi1S3MediaRef(ref)).toBe(true);
    const url = lineAttachMediaUrl(ref);
    expect(url).toContain("s3m%3A");
    expect(url).toContain(encodeURIComponent(key));
  });

  it("encodes moment-media refs the same way", () => {
    const key = "user-1/line-attach/photo.jpg";
    const ref = encodeMomentMediaRef(key);
    expect(lineAttachMediaUrl(ref)).toBe(
      `/api/moments/media?path=${encodeURIComponent(ref)}`,
    );
  });
});

describe("Line engagement soft counts", () => {
  it("shows OMG and views when > 0", () => {
    expect(softRailCount(0)).toBeNull();
    expect(softRailCount(3)).toBe("3");
    expect(softRailCount(12_400)).toBe("12K");
    expect(softRailCount(9400)).toBe("9.4K");
  });
});
