import { describe, expect, it } from "vitest";
import {
  assignIi1LaneSlots,
  formatIi1ProcessMediaHint,
  II1_LANE_MEDIA_MAX,
  validateIi1LaneMediaBatch,
} from "@/lib/media/ii1-process-media";
import { INSTAGRAM_IMAGE_MAX_BYTES, INSTAGRAM_VIDEO_MAX_BYTES } from "@/lib/media/instagram-limits";
import { assertOwnedIi1S3MediaRef, encodeIi1S3MediaRef } from "@/lib/media/ii1-s3-media";

describe("ii1 lane media slots", () => {
  it("appends after filled cells instead of replacing them", () => {
    const result = assignIi1LaneSlots({
      stepCount: 1,
      filledSteps: [0],
      fileCount: 3,
      preferStart: 0,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.slots).toEqual([1, 2, 3]);
    expect(result.nextStepCount).toBe(4);
  });

  it("fills an empty preferred start then continues", () => {
    const result = assignIi1LaneSlots({
      stepCount: 2,
      filledSteps: [0],
      fileCount: 2,
      preferStart: 1,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.slots).toEqual([1, 2]);
    expect(result.nextStepCount).toBe(3);
  });

  it("skips holes after a filled preferStart", () => {
    const result = assignIi1LaneSlots({
      stepCount: 3,
      filledSteps: [0, 2],
      fileCount: 1,
      preferStart: 0,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.slots).toEqual([1]);
  });

  it("caps a lane at 20 moments", () => {
    const result = assignIi1LaneSlots({
      stepCount: 20,
      filledSteps: Array.from({ length: 20 }, (_, i) => i),
      fileCount: 1,
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.message).toMatch(/20/);
  });
});

describe("ii1 lane media batch", () => {
  it("allows 20 photos on an empty lane", () => {
    const files = Array.from({ length: II1_LANE_MEDIA_MAX }, () => ({
      contentType: "image/jpeg",
      byteSize: 1024,
    }));
    const batch = validateIi1LaneMediaBatch(files, 0);
    expect(batch.ok).toBe(true);
  });

  it("rejects a 21st photo", () => {
    const batch = validateIi1LaneMediaBatch(
      [{ contentType: "image/jpeg", byteSize: 1024 }],
      II1_LANE_MEDIA_MAX,
    );
    expect(batch.ok).toBe(false);
  });

  it("uses Instagram image and video caps", () => {
    expect(
      validateIi1LaneMediaBatch([
        { contentType: "image/png", byteSize: INSTAGRAM_IMAGE_MAX_BYTES },
      ]).ok,
    ).toBe(true);
    expect(
      validateIi1LaneMediaBatch([
        { contentType: "image/png", byteSize: INSTAGRAM_IMAGE_MAX_BYTES + 1 },
      ]).ok,
    ).toBe(false);
    expect(
      validateIi1LaneMediaBatch([
        { contentType: "video/mp4", byteSize: INSTAGRAM_VIDEO_MAX_BYTES },
      ]).ok,
    ).toBe(true);
    expect(
      validateIi1LaneMediaBatch([
        { contentType: "video/mp4", byteSize: INSTAGRAM_VIDEO_MAX_BYTES + 1 },
      ]).ok,
    ).toBe(false);
  });

  it("exposes a hint without Instagram branding", () => {
    expect(formatIi1ProcessMediaHint()).toMatch(/8 MB/);
    expect(formatIi1ProcessMediaHint()).toMatch(/100 MB/);
    expect(formatIi1ProcessMediaHint()).toMatch(/20/);
    expect(formatIi1ProcessMediaHint()).not.toMatch(/Instagram/i);
  });
});

describe("owned s3m refs", () => {
  it("accepts a key under the user folder", () => {
    const ref = encodeIi1S3MediaRef("user-1/pending-abc/face.jpg");
    expect(assertOwnedIi1S3MediaRef("user-1", ref)).toBe("user-1/pending-abc/face.jpg");
  });

  it("rejects another user's key", () => {
    expect(() =>
      assertOwnedIi1S3MediaRef("user-1", encodeIi1S3MediaRef("user-2/m1/face.jpg")),
    ).toThrow(/Invalid media reference/);
  });
});
