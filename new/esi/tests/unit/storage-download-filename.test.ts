import { describe, expect, it } from "vitest";
import { storageDownloadFilename } from "@/lib/db/states";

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
