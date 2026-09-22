import { describe, expect, it } from "vitest";
import {
  isAllVaultsNavActive,
  isNewVaultNavActive,
  vaultDetailIdFromPath,
} from "@/lib/workspace/nav";

describe("vault folder rail paths", () => {
  it("treats only the vault list as All vaults", () => {
    expect(isAllVaultsNavActive("/projects")).toBe(true);
    expect(isAllVaultsNavActive("/projects/")).toBe(true);
    expect(isAllVaultsNavActive("/projects/new")).toBe(false);
    expect(isAllVaultsNavActive("/projects/abc-123")).toBe(false);
  });

  it("reads a vault desk id without catching New vault", () => {
    expect(vaultDetailIdFromPath("/projects/52991693-d2aa-48c0-9636-0c36291ee639")).toBe(
      "52991693-d2aa-48c0-9636-0c36291ee639",
    );
    expect(vaultDetailIdFromPath("/projects/new")).toBe(null);
    expect(vaultDetailIdFromPath("/projects/install")).toBe(null);
    expect(vaultDetailIdFromPath("/projects")).toBe(null);
    expect(isNewVaultNavActive("/projects/new")).toBe(true);
  });
});
