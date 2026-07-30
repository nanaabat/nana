import { describe, expect, it } from "vitest";
import { buildGosCliZip, zipStore } from "@/lib/gos/cli-bundle";

describe("gos cli bundle", () => {
  it("builds a zip with local file headers", () => {
    const zip = zipStore([
      { name: "gos-cli/hello.txt", data: Buffer.from("hello") },
    ]);
    expect(zip.readUInt32LE(0)).toBe(0x04034b50);
    expect(zip.includes(Buffer.from("hello"))).toBe(true);
  });

  it("bundles packages/gos-cli from the workspace", () => {
    const { zip, version } = buildGosCliZip();
    expect(version.length).toBeGreaterThan(0);
    expect(zip.length).toBeGreaterThan(100);
    expect(zip.includes(Buffer.from("gos-cli/bin/gos.js"))).toBe(true);
  });
});
