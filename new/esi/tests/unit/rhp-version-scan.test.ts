import { describe, expect, it } from "vitest";
import {
  compareSemver,
  readMaxSemverFromRhpBytes,
} from "@/lib/rhino/rhp-version-scan";

describe("readMaxSemverFromRhpBytes", () => {
  it("reads Dood v stamp from UTF-16LE plugin bytes", () => {
    const text = "noise Dood v1.8.31 · powered by ooo more [[[OOO_RHP:1.8.31]]] end";
    const rhp = Buffer.from(text, "utf16le");
    const v = readMaxSemverFromRhpBytes(rhp);
    expect(v).toBe("1.8.31");
    expect(compareSemver(v!, "1.8.30")).toBeGreaterThan(0);
  });

  it("compareSemver orders patches", () => {
    expect(compareSemver("1.8.31", "1.8.30")).toBe(1);
    expect(compareSemver("1.8.30", "1.8.30")).toBe(0);
    expect(compareSemver("1.8.29", "1.8.30")).toBe(-1);
  });
});
