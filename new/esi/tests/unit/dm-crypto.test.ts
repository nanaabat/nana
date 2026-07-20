import { afterEach, describe, expect, it, vi } from "vitest";

describe("dm-crypto", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("encrypts and decrypts with ESI_DM_ENCRYPTION_KEY hex", async () => {
    const keyHex = "a".repeat(64);
    vi.stubEnv("ESI_DM_ENCRYPTION_KEY", keyHex);
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");

    const { encryptDmBody, decryptDmBody, isEncryptedDmBody, DM_BODY_ENC_PREFIX } = await import(
      "@/lib/chat/dm-crypto"
    );

    const plain = "hi babe";
    const stored = encryptDmBody(plain);
    expect(isEncryptedDmBody(stored)).toBe(true);
    expect(stored.startsWith(DM_BODY_ENC_PREFIX)).toBe(true);
    expect(stored).not.toContain(plain);
    expect(decryptDmBody(stored)).toBe(plain);
  });

  it("passes through legacy plaintext", async () => {
    vi.stubEnv("ESI_DM_ENCRYPTION_KEY", "b".repeat(64));
    const { decryptDmBody, isEncryptedDmBody } = await import("@/lib/chat/dm-crypto");
    expect(isEncryptedDmBody("legacy hi")).toBe(false);
    expect(decryptDmBody("legacy hi")).toBe("legacy hi");
  });

  it("derives a key from SUPABASE_SERVICE_ROLE_KEY when DM key unset", async () => {
    vi.stubEnv("ESI_DM_ENCRYPTION_KEY", "");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-role-for-unit-test");

    const { encryptDmBody, decryptDmBody, isEncryptedDmBody } = await import("@/lib/chat/dm-crypto");
    const stored = encryptDmBody("secret dm");
    expect(isEncryptedDmBody(stored)).toBe(true);
    expect(decryptDmBody(stored)).toBe("secret dm");
  });
});
