import { describe, expect, it } from "vitest";
import { isCoreStyleVaultId, mintOooVaultId } from "@/lib/ooo/vault-bind";
import { currentSealIdForSheet } from "@/lib/db/vault-sheets";
import type { VaultSheetRecord } from "@/lib/db/vault-sheets";
import { SEAL_IMMUTABILITY } from "@/lib/vault/core-model";

describe("vault schema helpers", () => {
  it("mints core-style vault ids", () => {
    const id = mintOooVaultId();
    expect(isCoreStyleVaultId(id)).toBe(true);
  });

  it("prefers explicit current_seal_id over inferred tip", () => {
    const record = {
      seal_engine: "gos",
      current_seal_id: "explicit-seal",
    } as VaultSheetRecord;
    expect(currentSealIdForSheet(record, "newest-tip")).toBe("explicit-seal");
    expect(currentSealIdForSheet(undefined, "newest-tip")).toBe("newest-tip");
  });

  it("defines seal immutability contract", () => {
    expect(SEAL_IMMUTABILITY.definition).toMatch(/immutable/i);
    expect(SEAL_IMMUTABILITY.never.join(" ")).toMatch(/overwrite/i);
  });
});
