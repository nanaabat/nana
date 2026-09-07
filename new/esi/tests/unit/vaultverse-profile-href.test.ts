import { describe, expect, it } from "vitest";
import {
  ii1PersonHref,
  vaultversePersonHref,
  vaultverseVaultEntryHref,
  vaultverseVousHref,
} from "@/lib/vaultverse/profile-href";

describe("vaultverse profile href split", () => {
  it("sends Vaultverse people to the vault host", () => {
    expect(vaultversePersonHref("nana")).toBe("https://vault.tryesi.com/u/nana");
    expect(vaultversePersonHref("nana", "vault.tryesi.com")).toBe("/u/nana");
  });

  it("keeps II.I people on the II.I host", () => {
    expect(ii1PersonHref("nana")).toBe("https://ii.tryesi.com/u/nana");
    expect(ii1PersonHref("nana", "ii.tryesi.com")).toBe("/u/nana");
  });

  it("opens vault content from II.I into Vaultverse", () => {
    expect(
      vaultverseVaultEntryHref({
        handle: "nana",
        vaultId: "pid",
        slug: "loft",
        visibility: "public",
        host: "ii.tryesi.com",
      }),
    ).toBe("https://vault.tryesi.com/u/nana/loft");
    expect(vaultverseVousHref("ii.tryesi.com")).toBe(
      "https://vault.tryesi.com/projects?tab=vaultverse",
    );
  });
});
