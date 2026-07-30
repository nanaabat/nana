import { describe, expect, it } from "vitest";
import { ensureCadDownloadFilename, storageDownloadFilename } from "@/lib/db/states";

describe("storageDownloadFilename", () => {
  it("keeps CAD basename and extension", () => {
    expect(storageDownloadFilename("house.3dm")).toBe("house.3dm");
    expect(storageDownloadFilename("Board.ai")).toBe("Board.ai");
  });

  it("strips path separators and illegal characters", () => {
    expect(storageDownloadFilename("../../evil/path.rvt")).toBe("_.._evil_path.rvt");
    expect(storageDownloadFilename('site:plan*.dwg')).toBe("site_plan_.dwg");
  });

  it("falls back when empty", () => {
    expect(storageDownloadFilename("")).toBe("download.bin");
    expect(storageDownloadFilename(null)).toBe("download.bin");
  });
});

describe("ensureCadDownloadFilename", () => {
  it("repairs vault-title tip names missing .3dm (Windows Type: File)", () => {
    expect(ensureCadDownloadFilename("BAA")).toBe("BAA.3dm");
    expect(ensureCadDownloadFilename("BAA", "application/x-rhino-3dm")).toBe("BAA.3dm");
    expect(ensureCadDownloadFilename("house.3dm")).toBe("house.3dm");
  });

  it("defaults empty tip to tip.3dm", () => {
    expect(ensureCadDownloadFilename("")).toBe("tip.3dm");
    expect(ensureCadDownloadFilename(null)).toBe("tip.3dm");
  });
});
