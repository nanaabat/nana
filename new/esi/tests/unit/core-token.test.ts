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
    // base64url no-pad matches the Core's URL_SAFE_NO_PAD decoder.
    expect(parts[3]).not.toContain("=");
  });
});

describe("mintOooCoreTokenV2", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("falls back to v1 shape when grants are empty", async () => {
    vi.stubEnv("OOO_CORE_AUTH_SECRET", "test-secret");
    const { mintOooCoreTokenV2 } = await import("@/lib/ooo/core-token");
    const token = mintOooCoreTokenV2("user_1", []);
    expect(token).not.toBeNull();
    expect(token!.startsWith("v1.")).toBe(true);
  });

  it("mints v2 claims with vault roles", async () => {
    vi.stubEnv("OOO_CORE_AUTH_SECRET", "test-secret");
    const { mintOooCoreTokenV2, parseVaultClaims, encodeVaultClaims } = await import(
      "@/lib/ooo/core-token"
    );
    const grants = [
      { vault_id: "vault_a", role: "owner" as const },
      { vault_id: "vault_b", role: "contributor" as const },
    ];
    const token = mintOooCoreTokenV2("user_1", grants);
    expect(token).not.toBeNull();

    const parts = token!.split(".");
    expect(parts[0]).toBe("v2");
    expect(parts[2]).toBe(encodeVaultClaims("user_1", grants));

    const parsed = parseVaultClaims(parts[2]);
    expect(parsed.userId).toBe("user_1");
    expect(parsed.vaults.vault_a).toBe("owner");
    expect(parsed.vaults.vault_b).toBe("contributor");

    const expectedSig = createHmac("sha256", "test-secret")
      .update(`v2.${parts[1]}.${parts[2]}`)
      .digest("base64url");
    expect(parts[3]).toBe(expectedSig);
  });
});

describe("buildMistSessionInfo", () => {
  it("exposes beta collaborator cap and live mutator max", async () => {
    const { buildMistSessionInfo } = await import("@/lib/ooo/mist-grants");
    const { MIST_LIVE_MUTATORS_MAX, planLimits } = await import("@/lib/constants/plans");
    const info = buildMistSessionInfo("beta", [{ vault_id: "v1", role: "owner" }], {
      liveEnabled: true,
    });
    expect(info.max_collaborators).toBe(planLimits.beta.maxCollaborators);
    expect(info.live_mutators_max).toBe(MIST_LIVE_MUTATORS_MAX);
    expect(info.live_enabled).toBe(true);
    expect(info.vault_grants).toHaveLength(1);
  });

  it("clamps staff unlimited collaborator cap to Int32 for Rhino JSON", async () => {
    const { buildMistSessionInfo, mistJsonInt32 } = await import("@/lib/ooo/mist-grants");
    const info = buildMistSessionInfo("staff", [], { liveEnabled: true });
    expect(info.max_collaborators).toBe(2147483647);
    expect(info.max_collaborators).toBe(mistJsonInt32(Number.MAX_SAFE_INTEGER));
    expect(Number.isSafeInteger(info.max_collaborators)).toBe(true);
  });
});
