import { afterEach, describe, expect, it, vi } from "vitest";
import { getDesktopReleaseBaseUrl } from "@/lib/desktop/release";

describe("getDesktopReleaseBaseUrl", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("prefers explicit ESI_DESKTOP_RELEASE_BASE_URL", () => {
    vi.stubEnv("ESI_DESKTOP_RELEASE_BASE_URL", "https://example.com/rel/");
    vi.stubEnv("NEXT_PUBLIC_ESI_SITE_TIER", "test");
    expect(getDesktopReleaseBaseUrl()).toBe("https://example.com/rel");
  });

  it("defaults to desktop-test for test tier", () => {
    vi.stubEnv("ESI_DESKTOP_RELEASE_BASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_ESI_SITE_TIER", "test");
    expect(getDesktopReleaseBaseUrl()).toBe(
      "https://github.com/nanaabat/nana/releases/download/desktop-test",
    );
  });

  it("defaults to desktop-main for main tier", () => {
    vi.stubEnv("ESI_DESKTOP_RELEASE_BASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_ESI_SITE_TIER", "main");
    expect(getDesktopReleaseBaseUrl()).toBe(
      "https://github.com/nanaabat/nana/releases/download/desktop-main",
    );
  });
});
