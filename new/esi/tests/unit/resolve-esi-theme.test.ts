import { describe, expect, it } from "vitest";
import {
  hostFollowsOs,
  isMarketingLightLocked,
  OS_FOLLOW_HOSTS,
  resolveEsiTheme,
} from "@/lib/theme/resolve-esi-theme";

/** Guardrail: esi-test must follow OS dark/light on landing — do not regress to esi-main lock. */
describe("esi-test landing theme lock", () => {
  it("includes esi-test.vercel.app in OS_FOLLOW_HOSTS", () => {
    expect(OS_FOLLOW_HOSTS).toContain("esi-test.vercel.app");
  });

  it("follows OS on esi-test landing (dark when OS prefers dark)", () => {
    expect(hostFollowsOs("esi-test.vercel.app")).toBe(true);
    expect(isMarketingLightLocked("esi-test.vercel.app")).toBe(false);
    expect(resolveEsiTheme(null, "/", false, "esi-test.vercel.app")).toBe("dark");
    expect(resolveEsiTheme(null, "/", true, "esi-test.vercel.app")).toBe("light");
  });

  it("keeps esi-main production marketing light-only", () => {
    expect(isMarketingLightLocked("esi-main.vercel.app")).toBe(true);
    expect(resolveEsiTheme(null, "/", false, "esi-main.vercel.app")).toBe("light");
  });
});
