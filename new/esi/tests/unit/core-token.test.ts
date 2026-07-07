import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("mintOooCoreToken", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("returns null without OOO_CORE_AUTH_SECRET", async () => {
    vi.stubEnv("OOO_CORE_AUTH_SECRET", "");
    const { mintOooCoreToken } = await import("@/lib/ooo/core-token");
    expect(mintOooCoreToken("user_1")).toBeNull();
  });

  it("mints v1 tokens the Core can verify (HMAC-SHA256, base64url no-pad)", async () => {
    vi.stubEnv("OOO_CORE_AUTH_SECRET", "test-secret");
    const { mintOooCoreToken, CORE_TOKEN_TTL_SECONDS } = await import("@/lib/ooo/core-token");
    const token = mintOooCoreToken("user_1");
    expect(token).not.toBeNull();

    const parts = token!.split(".");
    expect(parts).toHaveLength(4);
    expect(parts[0]).toBe("v1");
    expect(parts[2]).toBe("user_1");

    const exp = Number(parts[1]);
    const now = Math.floor(Date.now() / 1000);
    expect(exp).toBeGreaterThan(now);
    expect(exp).toBeLessThanOrEqual(now + CORE_TOKEN_TTL_SECONDS + 5);

    const expectedSig = createHmac("sha256", "test-secret")
      .update(`v1.${parts[1]}.user_1`)
      .digest("base64url");
    expect(parts[3]).toBe(expectedSig);
    // base64url no-pad — matches the Core's URL_SAFE_NO_PAD decoder.
    expect(parts[3]).not.toContain("=");
  });
});
