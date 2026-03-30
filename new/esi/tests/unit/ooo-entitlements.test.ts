import { describe, expect, test, vi, beforeEach, afterEach } from "vitest";

describe("OOO entitlements", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("default enables all modules when env empty", async () => {
    vi.stubEnv("ESI_OOO_ENABLED_MODULES", "");
    vi.stubEnv("ESI_OOO_BUNDLE_HINT", "");
    const { getOOOEntitlements } = await import("@/lib/ooo/entitlements");
    const e = getOOOEntitlements();
    expect(e.source).toBe("default");
    expect(e.modules.length).toBeGreaterThan(3);
    expect(e.modules).toContain("OOO-COMMIT-1");
  });

  test("env parses comma- and space-separated list", async () => {
    vi.stubEnv("ESI_OOO_ENABLED_MODULES", "OOO-COMMIT-1, OOO-MAP-1");
    vi.stubEnv("ESI_OOO_BUNDLE_HINT", "echo");
    const { getOOOEntitlements, isModuleEnabled } = await import("@/lib/ooo/entitlements");
    const e = getOOOEntitlements();
    expect(e.source).toBe("env");
    expect(e.modules).toEqual(["OOO-COMMIT-1", "OOO-MAP-1"]);
    expect(e.bundle_hint).toBe("echo");
    expect(isModuleEnabled(e, "OOO-MAP-1")).toBe(true);
    expect(isModuleEnabled(e, "OOO-EXPORT-1")).toBe(false);
  });
});
