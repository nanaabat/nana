import { describe, expect, it } from "vitest";
import {
  extensionForMime,
  pickManualVaultViewcardFaceKey,
  softVaultFaceStorageError,
  validateVaultFaceFile,
  vaultViewcardPreviewApiUrl,
  vaultViewcardStoragePath,
} from "@/lib/chronicle/vault-viewcard-manual";

describe("vault-viewcard-manual", () => {
  it("maps mime to extension", () => {
    expect(extensionForMime("image/png")).toBe("png");
    expect(extensionForMime("image/webp")).toBe("webp");
    expect(extensionForMime("image/jpeg")).toBe("jpg");
    expect(extensionForMime("video/mp4")).toBe("mp4");
    expect(extensionForMime("video/webm")).toBe("webm");
    expect(extensionForMime("video/quicktime")).toBe("mov");
  });

  it("builds stable AWS storage and preview paths", () => {
    expect(vaultViewcardStoragePath("abc", "png")).toBe("vault-viewcard/abc/face.png");
    expect(vaultViewcardStoragePath("abc", "mp4")).toBe("vault-viewcard/abc/face.mp4");
    expect(vaultViewcardPreviewApiUrl("abc")).toBe("/api/projects/abc/viewcard/preview");
  });

  it("prefers a video face key over a still", () => {
    expect(
      pickManualVaultViewcardFaceKey("vault-viewcard/abc/", [
        "vault-viewcard/abc/face.jpg",
        "vault-viewcard/abc/face.mp4",
      ]),
    ).toBe("vault-viewcard/abc/face.mp4");
  });

  it("validates still and video faces", () => {
    expect(
      validateVaultFaceFile({ contentType: "image/jpeg", byteSize: 1024 }),
    ).toMatchObject({ ok: true, kind: "image" });
    expect(
      validateVaultFaceFile({ contentType: "video/mp4", byteSize: 1024 * 1024 }),
    ).toMatchObject({ ok: true, kind: "video" });
    expect(
      validateVaultFaceFile({ contentType: "application/pdf", byteSize: 10 }),
    ).toMatchObject({ ok: false });
  });

  it("soft-maps storage errors", () => {
    expect(softVaultFaceStorageError(new Error("getaddrinfo ENOTFOUND xyz.supabase.co"))).toMatch(
      /vault face storage/i,
    );
    expect(softVaultFaceStorageError(new Error("ESI_II1_MEDIA_S3_BUCKET is not set"))).toMatch(
      /not available/i,
    );
  });
});
