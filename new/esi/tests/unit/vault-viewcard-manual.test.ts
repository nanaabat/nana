import { describe, expect, it } from "vitest";
import {
  extensionForMime,
  vaultViewcardPreviewApiUrl,
  vaultViewcardStoragePath,
} from "@/lib/chronicle/vault-viewcard-manual";

describe("vault-viewcard-manual", () => {
  it("maps mime to extension", () => {
    expect(extensionForMime("image/png")).toBe("png");
    expect(extensionForMime("image/webp")).toBe("webp");
    expect(extensionForMime("image/jpeg")).toBe("jpg");
  });

  it("builds stable storage and preview paths", () => {
    expect(vaultViewcardStoragePath("abc", "png")).toBe("abc/vault-viewcard/face.png");
    expect(vaultViewcardPreviewApiUrl("abc")).toBe("/api/projects/abc/viewcard/preview");
  });
});
