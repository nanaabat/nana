import { describe, expect, it } from "vitest";
import { buildEngineProfilesForUser } from "@/lib/ooo/engine-profiles";
import { buildOOOEngineManifest } from "@/lib/ooo/engine-manifest";
import { OOO_MVP1_SHIP } from "@/lib/ooo/mvp1-ship";

describe("OOO engine profiles", () => {
  it("ships OOO MVP 1 (Echo) and merge variant when all modules enabled", () => {
    const ent = {
      modules: [
        "OOO-COMMIT-1",
        "OOO-MAP-1",
        "OOO-FILE-1",
        "OOO-PTR-1",
        "OOO-MERGE-1",
      ] as const,
      bundle_hint: "echo",
      source: "default" as const,
    };
    const manifest = buildOOOEngineManifest();
    const profiles = buildEngineProfilesForUser(ent, manifest.named_bundles);
    const ids = profiles.map((p) => p.id);
    expect(ids).toContain("OOO-ECHO-r1");
    expect(ids).not.toContain("OOO-MOMENT-r1");
    expect(ids).toContain("OOO-ECHO-r1@merge-classic");
    const mvp1 = profiles.find((p) => p.id === "OOO-ECHO-r1");
    expect(mvp1?.label).toBe(OOO_MVP1_SHIP.label);
  });

  it("does not use Chronicle as a profile id", () => {
    const ent = {
      modules: ["OOO-COMMIT-1", "OOO-PTR-1"] as const,
      bundle_hint: null,
      source: "default" as const,
    };
    const profiles = buildEngineProfilesForUser(ent);
    for (const p of profiles) {
      expect(p.id.toLowerCase()).not.toBe("chronicle");
      expect(p.label.toLowerCase()).not.toBe("chronicle");
    }
  });
});
