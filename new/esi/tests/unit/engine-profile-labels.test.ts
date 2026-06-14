import { describe, expect, it } from "vitest";
import {
  engineProfileBundleChip,
  engineProfileDialLabel,
  engineProfileDialTitle,
  engineProfileMenuDescription,
  engineProfileTriggerLabel,
} from "@/lib/ooo/engine-profile-labels";
import type { OooEngineProfile } from "@/lib/ooo/engine-profiles";

const echoProfile: OooEngineProfile = {
  id: "OOO-ECHO-r1",
  label: "OOO MVP 1",
  description: "Spatial Chronicle + Jump on Esi",
  bundle_code: "OOO-ECHO",
  bundle_revision: 1,
  formula: "echo",
  module_pins: ["OOO-COMMIT-1"],
  is_default: true,
};

const mergeProfile: OooEngineProfile = {
  ...echoProfile,
  id: "OOO-ECHO-r1@merge-classic",
  label: "OOO MVP 1 · Merge room",
  description: "Human merge (Merge v1)",
  merge_module: "OOO-MERGE-1",
  is_default: false,
};

describe("engine profile dial labels", () => {
  it("uses short dial labels for Time machine slots", () => {
    expect(engineProfileDialLabel(echoProfile)).toBe("MVP 1");
    expect(engineProfileDialLabel(mergeProfile)).toBe("MERGE");
  });

  it("builds hover titles from label and description", () => {
    expect(engineProfileDialTitle(echoProfile)).toContain("OOO MVP 1");
    expect(engineProfileDialTitle(mergeProfile)).toContain("Merge");
  });

  it("formats menu chips and trigger labels for the engine dropdown", () => {
    expect(engineProfileTriggerLabel(echoProfile)).toBe("OOO MVP 1");
    expect(engineProfileMenuDescription(echoProfile)).toContain("Chronicle");
    expect(engineProfileBundleChip(echoProfile)).toBe("ECHO-r1");
    expect(engineProfileBundleChip(mergeProfile)).toContain("merge");
  });
});
