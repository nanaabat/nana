import { describe, expect, it } from "vitest";
import {
  gosConcurrentLaneKey,
  isGosMainLane,
  normalizeGosLaneKey,
} from "@/lib/gos/lanes";
import { canGosReadVault, canGosSealVault, type ProjectRole } from "@/lib/db/project-access";
import { prepareGosHostDeltaManifest } from "@/lib/gos/host-delta";
import { GOS_LANE_MAIN } from "@/lib/gos/types";

describe("GOS lanes", () => {
  it("normalizes main and rejects bad keys", () => {
    expect(normalizeGosLaneKey(undefined)).toBe(GOS_LANE_MAIN);
    expect(() => normalizeGosLaneKey("bad key")).toThrow();
    expect(() => normalizeGosLaneKey("../x")).toThrow();
    expect(normalizeGosLaneKey("study-a")).toBe("study-a");
    expect(isGosMainLane("main")).toBe(true);
  });

  it("builds unique concurrent lane keys", () => {
    const a = gosConcurrentLaneKey("aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee");
    const b = gosConcurrentLaneKey("aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee");
    expect(a.startsWith("concurrent-aaaaaaaa")).toBe(true);
    expect(a).not.toBe(b);
  });
});

describe("GOS vault ACL roles", () => {
  const cases: Array<[ProjectRole, boolean, boolean]> = [
    ["owner", true, true],
    ["maintainer", true, true],
    ["contributor", true, true],
    ["reviewer", false, true],
    ["viewer", false, true],
    ["none", false, false],
  ];
  for (const [role, seal, read] of cases) {
    it(`${role}: seal=${seal} read=${read}`, () => {
      expect(canGosSealVault(role)).toBe(seal);
      expect(canGosReadVault(role)).toBe(read);
    });
  }
});

describe("GOS host_delta contract", () => {
  it("builds a host_delta manifest for any host_tool", () => {
    const hash = "a".repeat(64);
    const m = prepareGosHostDeltaManifest({
      sheet_key: "tower.3dm",
      host_tool: "Rhino",
      pieces: [{ index: 0, blob_hash: hash, byte_size: 12, kind: "geometry" }],
    });
    expect(m.schema).toBe("gos_host_delta_manifest_v1");
    expect(m.host_tool).toBe("rhino");
    expect(m.pieces[0].kind).toBe("geometry");
  });
});
