import { describe, expect, it } from "vitest";
import {
  formatVaultDisplayTitle,
  formatVaultDisplayTitleForListItem,
  isUntitledVaultTitle,
  shortVaultDisambiguator,
  vaultDisplayTitleDuplicateKeys,
} from "@/lib/ooo/format-vault-display-title";

describe("formatVaultDisplayTitle", () => {
  it("flags placeholder titles", () => {
    expect(isUntitledVaultTitle("")).toBe(true);
    expect(isUntitledVaultTitle("Untitled")).toBe(true);
    expect(isUntitledVaultTitle("rhino-session")).toBe(true);
    expect(isUntitledVaultTitle("LAND")).toBe(false);
  });

  it("appends short id for untitled vaults", () => {
    expect(
      formatVaultDisplayTitle({
        title: "Untitled vault",
        canonicalVaultId: "proj_01M1FBYS0CGB16JKTS4MF1VYPP",
      }),
    ).toBe("Untitled vault · F1VYPP");
  });

  it("keeps named vaults unchanged", () => {
    expect(formatVaultDisplayTitle({ title: "Banana Chair" })).toBe("Banana Chair");
  });

  it("disambiguates duplicate named titles in lists", () => {
    const items = [
      { id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee", title: "LAND" },
      { id: "bbbbbbbb-cccc-dddd-eeee-ffffffffffff", title: "LAND" },
      { id: "cccccccc-dddd-eeee-ffff-000000000000", title: "Studio" },
    ];
    const dupes = vaultDisplayTitleDuplicateKeys(items);
    expect(dupes.has("land")).toBe(true);
    expect(formatVaultDisplayTitleForListItem(items[0]!, dupes)).toBe("LAND · aaaaaaaa");
    expect(formatVaultDisplayTitleForListItem(items[2]!, dupes)).toBe("Studio");
  });

  it("uses project id when canonical vault missing", () => {
    expect(shortVaultDisambiguator({ projectId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee" })).toBe(
      "aaaaaaaa",
    );
  });
});
