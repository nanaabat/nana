import { describe, expect, it } from "vitest";
import { parseIi1PresignResponse } from "@/lib/media/ii1-s3-presign-parse";

describe("parseIi1PresignResponse", () => {
  it("reads a flat presign body", () => {
    const parsed = parseIi1PresignResponse({
      ok: true,
      signedUrl: "https://esi-ii1.s3.us-east-2.amazonaws.com/u1/m1/face.jpg?X-Amz-Algorithm=AWS4",
      objectKey: "u1/m1/face.jpg",
      mediaRef: "s3m:u1/m1/face.jpg",
    });
    expect(parsed.signedUrl).toMatch(/^https:\/\//);
    expect(parsed.mediaRef).toBe("s3m:u1/m1/face.jpg");
  });

  it("reads nested data envelopes", () => {
    const parsed = parseIi1PresignResponse({
      data: {
        signed_url: "https://esi-ii1.s3.us-east-2.amazonaws.com/u1/m1/face.jpg?sig=1",
        object_key: "u1/m1/face.jpg",
      },
    });
    expect(parsed.signedUrl).toMatch(/^https:\/\//);
    expect(parsed.mediaRef).toBe("s3m:u1/m1/face.jpg");
  });

  it("recovers a media ref from the signed URL when keys are missing", () => {
    const parsed = parseIi1PresignResponse({
      url: "https://esi-ii1.s3.us-east-2.amazonaws.com/u1/pending-abc/face.jpg?X-Amz-Signature=abc",
    });
    expect(parsed.signedUrl).toMatch(/^https:\/\//);
    expect(parsed.mediaRef).toBe("s3m:u1/pending-abc/face.jpg");
  });

  it("reads PascalCase fields and double-encoded JSON", () => {
    const inner = JSON.stringify({
      SignedUrl: "https://esi-ii1.s3.us-east-2.amazonaws.com/u1/m1/face.jpg?X-Amz-Algorithm=AWS4",
      ObjectKey: "u1/m1/face.jpg",
    });
    const parsed = parseIi1PresignResponse(inner);
    expect(parsed.signedUrl).toMatch(/^https:\/\//);
    expect(parsed.mediaRef).toBe("s3m:u1/m1/face.jpg");
  });
});
