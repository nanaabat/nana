import { describe, expect, it } from "vitest";
import {
  dedupeSheetFilenames,
  sanitizeVaultFolderName,
} from "@/lib/ooo/vault-package";

describe("vault package naming", () => {
  it("sanitizes folder names (no path escape)", () => {
    expect(sanitizeVaultFolderName("BAN")).toBe("BAN");
    expect(sanitizeVaultFolderName("../evil")).toBe("evil");
    expect(sanitizeVaultFolderName("a/b\\c:d")).toBe("a_b_c_d");
    expect(sanitizeVaultFolderName("")).toBe("vault");
  });

  it("dedupes colliding sheet filenames", () => {
    expect(dedupeSheetFilenames(["Untitled.3dm", "Untitled.3dm", "BAN.3dm"])).toEqual([
      "Untitled.3dm",
      "Untitled__2.3dm",
      "BAN.3dm",
    ]);
  });
});
