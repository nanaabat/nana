import { describe, expect, it } from "vitest";
import {
  FORK_PACKAGE_SCHEMA_VERSION,
  isForkPackageOpenExactReady,
  type ForkPackage,
} from "@/lib/ooo/fork-package";

function samplePackage(overrides: Partial<ForkPackage> = {}): ForkPackage {
  return {
    schema_version: FORK_PACKAGE_SCHEMA_VERSION,
    host_tool: "rhino",
    parent_vault_id: "parent",
    child_vault_id: "child",
    tip_record_id: "rec_tip",
    tip_artifact: {
      content_type: "application/x-rhino-3dm",
      content_hash: "sha256:abc",
    },
    history_record_ids: ["rec_tip"],
    geometry_pool_hashes: ["sha256:mesh1"],
    vault_anchor: { vault_id: "child" },
    ...overrides,
  };
}

describe("fork-package", () => {
  it("accepts a complete Open Exact package", () => {
    expect(isForkPackageOpenExactReady(samplePackage())).toBe(true);
  });

  it("rejects hollow packages (no tip artifact hash)", () => {
    expect(
      isForkPackageOpenExactReady(
        samplePackage({
          tip_artifact: { content_type: "application/x-rhino-3dm", content_hash: "" },
        })
      )
    ).toBe(false);
  });

  it("rejects empty history slice", () => {
    expect(isForkPackageOpenExactReady(samplePackage({ history_record_ids: [] }))).toBe(false);
  });

  it("requires license accept for real licenses only", async () => {
    const { licenseRequiresForkAccept, licenseSnapshotFromKey, assembleForkPackage } =
      await import("@/lib/ooo/fork-package");
    expect(licenseRequiresForkAccept("none")).toBe(false);
    expect(licenseRequiresForkAccept(null)).toBe(false);
    expect(licenseRequiresForkAccept("cc-by-4.0")).toBe(true);
    expect(licenseSnapshotFromKey("cc-by-4.0")?.title).toMatch(/CC BY/);
    const pkg = assembleForkPackage({
      host: {
        host_tool: "rhino",
        tip_record_id: "rec",
        tip_artifact: { content_type: "application/x-rhino-3dm", content_hash: "sha256:x" },
      },
      parentVaultId: "p",
      childVaultId: "c",
    });
    expect(isForkPackageOpenExactReady(pkg)).toBe(true);
  });
});
