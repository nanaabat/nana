import { describe, expect, it } from "vitest";
import {
  II1_SPLASH_BG,
  II1_SPLASH_COLORS,
  II1_SPLASH_TOTAL_MS,
  shouldPlayIi1LaunchSplash,
} from "@/lib/ii1/splash";
import { II1_SPLASH_HARD_CAP_MS } from "@/lib/ii1/phone-boot";

describe("II.I launch splash", () => {
  it("locks the splash field to the Ladder / feed light bg", () => {
    expect(II1_SPLASH_BG).toBe("#f5f5f7");
    expect(II1_SPLASH_COLORS.teal).toBe("#24a189");
    expect(II1_SPLASH_COLORS.coral).toBe("#f2572e");
    expect(II1_SPLASH_COLORS.purple).toBe("#6b5aaf");
  });

  it("stays Instagram-fast (under 1.1s into Ladder home)", () => {
    expect(II1_SPLASH_TOTAL_MS).toBeLessThanOrEqual(1100);
  });

  it("caps wait for home ready so splash never sticks", () => {
    expect(II1_SPLASH_HARD_CAP_MS).toBeGreaterThanOrEqual(II1_SPLASH_TOTAL_MS);
    expect(II1_SPLASH_HARD_CAP_MS).toBeLessThanOrEqual(2000);
  });

  it("always plays for phone preview / force", () => {
    expect(shouldPlayIi1LaunchSplash({ phonePreview: true })).toBe(true);
    expect(shouldPlayIi1LaunchSplash({ force: true })).toBe(true);
  });

  it("skips desktop browser sessions without standalone or narrow phone", () => {
    expect(
      shouldPlayIi1LaunchSplash({
        standalone: false,
        narrowPhone: false,
      }),
    ).toBe(false);
  });
});
