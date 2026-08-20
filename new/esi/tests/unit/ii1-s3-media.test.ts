import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  assertOwnedIi1S3MediaRef,
  decodeIi1S3MediaRef,
  encodeIi1S3MediaRef,
  ii1MediaS3Configured,
  ii1S3MediaObjectKey,
  isIi1S3MediaRef,
  usableIi1S3MediaRef,
} from "@/lib/media/ii1-s3-media";
import { resolveMomentMediaRef } from "@/lib/media/moment-media-ref";

const ENV_KEYS = [
  "ESI_II1_MEDIA_S3_BUCKET",
  "ESI_II1_MEDIA_AWS_ACCESS_KEY_ID",
  "ESI_II1_MEDIA_AWS_SECRET_ACCESS_KEY",
  "AWS_ACCESS_KEY_ID",
  "AWS_SECRET_ACCESS_KEY",
] as const;

const saved: Record<string, string | undefined> = {};

function stashEnv() {
  for (const key of ENV_KEYS) saved[key] = process.env[key];
}

function restoreEnv() {
  for (const key of ENV_KEYS) {
    const value = saved[key];
    if (value == null) delete process.env[key];
    else process.env[key] = value;
  }
}

beforeEach(() => {
  stashEnv();
});

afterEach(() => {
  restoreEnv();
});

describe("ii1 s3 media refs", () => {
  it("encodes and decodes s3m keys", () => {
    const key = "user-1/moment-2/face.jpg";
    const ref = encodeIi1S3MediaRef(key);
    expect(ref).toBe("s3m:user-1/moment-2/face.jpg");
    expect(isIi1S3MediaRef(ref)).toBe(true);
    expect(decodeIi1S3MediaRef(ref)).toBe(key);
  });

  it("builds object keys under user/moment", () => {
    const key = ii1S3MediaObjectKey({
      userId: "u1",
      momentId: "m1",
      contentType: "image/png",
      filename: "Shot 01.png",
    });
    expect(key).toBe("u1/m1/Shot_01.png");
  });

  it("resolves s3m refs through the media proxy", () => {
    const url = resolveMomentMediaRef("s3m:u1/m1/face.jpg");
    expect(url).toBe("/api/moments/media?path=s3m%3Au1%2Fm1%2Fface.jpg");
  });

  it("keeps mm refs on the existing proxy", () => {
    const url = resolveMomentMediaRef("mm:u1/m1/face.jpg");
    expect(url).toBe("/api/moments/media?path=u1%2Fm1%2Fface.jpg");
  });

  it("is unconfigured without bucket and keys", () => {
    delete process.env.ESI_II1_MEDIA_S3_BUCKET;
    delete process.env.ESI_II1_MEDIA_AWS_ACCESS_KEY_ID;
    delete process.env.ESI_II1_MEDIA_AWS_SECRET_ACCESS_KEY;
    delete process.env.AWS_ACCESS_KEY_ID;
    delete process.env.AWS_SECRET_ACCESS_KEY;
    expect(ii1MediaS3Configured()).toBe(false);
  });

  it("is configured when bucket and ESI keys are set", () => {
    process.env.ESI_II1_MEDIA_S3_BUCKET = "esi-ii1-media-test";
    process.env.ESI_II1_MEDIA_AWS_ACCESS_KEY_ID = "AKIAEXAMPLE";
    process.env.ESI_II1_MEDIA_AWS_SECRET_ACCESS_KEY = "secret";
    expect(ii1MediaS3Configured()).toBe(true);
  });

  it("accepts signed S3 URLs as owned refs", () => {
    const url =
      "https://esi-ii1.s3.us-east-2.amazonaws.com/user-1/pending-abc/face.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256";
    expect(assertOwnedIi1S3MediaRef("user-1", url)).toBe("user-1/pending-abc/face.jpg");
    expect(assertOwnedIi1S3MediaRef("user-1", `s3m:${url}`)).toBe("user-1/pending-abc/face.jpg");
  });

  it("does not treat blob URLs as refs", () => {
    expect(usableIi1S3MediaRef("blob:https://tryesi.com/abc", "user-1")).toBe("");
  });

  it("strips query strings and recovers the owner folder from a path-style URL", () => {
    const url =
      "https://s3.us-east-2.amazonaws.com/esi-ii1/user-1/pending-abc/face.jpg?X-Amz-Credential=AKIA%2F2026";
    expect(assertOwnedIi1S3MediaRef("user-1", url)).toBe("user-1/pending-abc/face.jpg");
  });

  it("accepts a doubled s3m prefix", () => {
    expect(assertOwnedIi1S3MediaRef("user-1", "s3m:s3m:user-1/m1/face.jpg")).toBe(
      "user-1/m1/face.jpg",
    );
  });
});
