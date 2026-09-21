import { describe, expect, it } from "vitest";
import {
  compareSemver,
  readMaxSemverFromRhpBytes,
} from "@/lib/rhino/rhp-version-scan";

describe("readMaxSemverFromRhpBytes", () => {
  it("reads Dood v stamp from UTF-16LE plugin bytes", () => {
    const text = "noise Dood v1.8.38 · powered by ooo more [[[OOO_RHP:1.8.38]]] end";
    const rhp = Buffer.from(text, "utf16le");
    const v = readMaxSemverFromRhpBytes(rhp);
    expect(v).toBe("1.8.38");
    expect(compareSemver(v!, "1.8.36")).toBeGreaterThan(0);
  });

  it("reads stamp at odd UTF-16 alignment (PE string heap)", () => {
    const stamp = Buffer.from("[[[OOO_RHP:1.8.38]]]", "utf16le");
    const rhp = Buffer.concat([Buffer.from([0x00]), stamp, Buffer.from([0x00, 0x00])]);
    expect(readMaxSemverFromRhpBytes(rhp)).toBe("1.8.38");
  });

  it("compareSemver orders patches", () => {
    expect(compareSemver("1.8.38", "1.8.36")).toBe(1);
    expect(compareSemver("1.8.36", "1.8.36")).toBe(0);
    expect(compareSemver("1.8.35", "1.8.36")).toBe(-1);
  });
});
