import { describe, expect, it } from "vitest";
import { spawnSyncSafe } from "@/lib/preview/spawn-sync";

describe("spawnSyncSafe", () => {
  it("returns a result object instead of throwing when the binary is missing", () => {
    const result = spawnSyncSafe("esi-missing-preview-binary", ["--version"], {
      encoding: "utf8",
      timeout: 1000,
    });
    expect(result.status === 0).toBe(false);
    expect(typeof result.stderr).toBe("string");
  });
});
