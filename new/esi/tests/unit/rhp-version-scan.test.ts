import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  compareSemver,
  readMaxSemverFromRhpBytes,
} from "@/lib/rhino/rhp-version-scan";

describe("readMaxSemverFromRhpBytes", () => {
  it("reads Dood v stamp from bundled rhino8.rhp", () => {
    const rhp = readFileSync(
      join(process.cwd(), "data/rhino-beta/Ooo.Rhino.rhp8"),
    );
    const v = readMaxSemverFromRhpBytes(rhp);
    expect(v).toBeTruthy();
    expect(compareSemver(v!, "1.8.29")).toBeGreaterThanOrEqual(0);
  });
});
