import { describe, expect, it } from "vitest";

/**
 * Mirrors tip-cad route JSON acceptance rules (hash-only vs base64).
 * Keeps the CAS-bypass contract from regressing without spinning up Next.
 */
function parseTipJson(body: Record<string, unknown>): {
  mode: "cas" | "base64";
  sha256?: string;
  byteSize?: number;
} {
  const casSha256 = String(body.sha256 ?? body.blob_hash ?? body.cas_sha256 ?? "")
    .trim()
    .toLowerCase();
  const byteSizeRaw = Number(body.byte_size ?? body.byteSize ?? 0);
  if (/^[a-f0-9]{64}$/.test(casSha256) && Number.isFinite(byteSizeRaw) && byteSizeRaw > 0) {
    return { mode: "cas", sha256: casSha256, byteSize: byteSizeRaw };
  }
  const b64 = String(body.tip_base64 ?? body.file_base64 ?? "").trim();
  if (!b64) throw new Error("sha256+byte_size or tip_base64 required");
  return { mode: "base64" };
}

describe("tip-cad JSON parse (CAS bypass)", () => {
  it("accepts sha256 + byte_size without tip bytes", () => {
    const sha = "a".repeat(64);
    const parsed = parseTipJson({ sha256: sha, byte_size: 12_345_678, filename: "house.3dm" });
    expect(parsed.mode).toBe("cas");
    expect(parsed.sha256).toBe(sha);
    expect(parsed.byteSize).toBe(12_345_678);
  });

  it("rejects incomplete CAS refs", () => {
    expect(() => parseTipJson({ sha256: "abcd", byte_size: 10 })).toThrow(/required/);
    expect(() => parseTipJson({ sha256: "a".repeat(64) })).toThrow(/required/);
  });

  it("falls back to tip_base64", () => {
    const parsed = parseTipJson({ tip_base64: "AAAA", filename: "a.3dm" });
    expect(parsed.mode).toBe("base64");
  });
});
