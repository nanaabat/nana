import { describe, expect, it } from "vitest";
import { isDataAvatarUrl, sanitizeAvatarUrl } from "@/lib/profile/avatar-url";

describe("sanitizeAvatarUrl", () => {
  it("rejects data URLs", () => {
    expect(isDataAvatarUrl("data:image/png;base64,aaa")).toBe(true);
    expect(sanitizeAvatarUrl("data:image/png;base64,aaa")).toBeNull();
  });

  it("resolves s3m refs through the media proxy", () => {
    expect(sanitizeAvatarUrl("s3m:user-1/avatar.jpg")).toBe(
      "/api/moments/media?path=s3m%3Auser-1%2Favatar.jpg",
    );
  });

  it("keeps https URLs", () => {
    expect(sanitizeAvatarUrl("https://cdn.example/a.jpg")).toBe("https://cdn.example/a.jpg");
  });

  it("resolves mm refs through the media proxy", () => {
    expect(sanitizeAvatarUrl("mm:user-1/pending-a/avatar.jpg")).toBe(
      "/api/moments/media?path=user-1%2Fpending-a%2Favatar.jpg",
    );
  });

  it("keeps already-proxied avatar URLs", () => {
    const proxy = "/api/moments/media?path=s3m%3Auser-1%2Fpending-a%2Favatar.jpg";
    expect(sanitizeAvatarUrl(proxy)).toBe(proxy);
  });
});
