import { afterEach, describe, expect, it, vi } from "vitest";

describe("careers book token", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("round-trips and binds applicationId+email", async () => {
    vi.stubEnv("ESI_ISSUE_FORM_SECRET", "unit-careers-book-secret");
    const { createCareersBookToken, verifyCareersBookToken } = await import(
      "@/lib/careers/book-token"
    );
    const token = createCareersBookToken({
      applicationId: "app-1",
      email: "Hire@Example.com",
    });
    expect(token).toBeTruthy();
    expect(verifyCareersBookToken(token!)).toEqual({
      applicationId: "app-1",
      email: "hire@example.com",
      exp: expect.any(Number),
      jti: expect.any(String),
    });
    expect(verifyCareersBookToken(token!)!.jti.length).toBeGreaterThan(8);
    expect(verifyCareersBookToken(`${token}x`)).toBeNull();
  });
});

describe("resolveAdminCapabilities empty override", () => {
  afterEach(() => {
    vi.resetModules();
    vi.restoreAllMocks();
  });

  it("does not expand empty sanitized capabilities to full team access", async () => {
    vi.doMock("@/lib/auth/require-admin", () => ({
      isOgAdminEmail: () => false,
      getAdminUserOrNull: async () => null,
    }));
    vi.doMock("@/lib/db/team-admins", () => ({
      getTeamAdminCapabilities: async () => ["not_a_real_cap"],
    }));
    const { resolveAdminCapabilities } = await import("@/lib/auth/require-capability");
    await expect(resolveAdminCapabilities("team@example.com")).resolves.toEqual([]);
  });
});
