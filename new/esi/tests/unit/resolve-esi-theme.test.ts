import { describe, expect, it } from "vitest";
import {
  hostFollowsOs,
  isEsiPreviewHost,
  isMarketingLightLocked,
  OS_FOLLOW_HOSTS,
  resolveEsiTheme,
} from "@/lib/theme/resolve-esi-theme";

describe("landing theme (esi-test + esi-main)", () => {
  it("includes both Vercel production hosts in OS_FOLLOW_HOSTS", () => {
    expect(OS_FOLLOW_HOSTS).toContain("esi-test.vercel.app");
    expect(OS_FOLLOW_HOSTS).toContain("esi-main.vercel.app");
  });

  it("follows OS on esi-test landing", () => {
    expect(hostFollowsOs("esi-test.vercel.app")).toBe(true);
    expect(isMarketingLightLocked("esi-test.vercel.app")).toBe(false);
    expect(resolveEsiTheme(null, "/", false, "esi-test.vercel.app")).toBe("dark");
    expect(resolveEsiTheme(null, "/", true, "esi-test.vercel.app")).toBe("light");
  });

  it("follows OS on esi-main landing (same AbaLanding as esi-test)", () => {
    expect(hostFollowsOs("esi-main.vercel.app")).toBe(true);
    expect(isMarketingLightLocked("esi-main.vercel.app")).toBe(false);
    expect(resolveEsiTheme(null, "/", false, "esi-main.vercel.app")).toBe("dark");
    expect(resolveEsiTheme(null, "/", true, "esi-main.vercel.app")).toBe("light");
  });

  it("recognizes Vercel preview aliases for both projects", () => {
    expect(isEsiPreviewHost("esi-test-git-staging-turksonnanaabaa-3361s-projects.vercel.app")).toBe(true);
    expect(isEsiPreviewHost("esi-main-git-main-turksonnanaabaa-3361s-projects.vercel.app")).toBe(true);
    expect(hostFollowsOs("esi-main-git-main-turksonnanaabaa-3361s-projects.vercel.app")).toBe(true);
  });
});
