import { describe, expect, it } from "vitest";
import {
  compareDottedVersion,
  echoVersionGate,
} from "../../scripts/promote-parity-check.mjs";

describe("promote parity Echo version gate", () => {
  it("compares dotted versions numerically", () => {
    expect(compareDottedVersion("1.8.51", "1.8.50")).toBe(1);
    expect(compareDottedVersion("1.8.9", "1.8.50")).toBe(-1);
    expect(compareDottedVersion("1.8.50", "1.8.50")).toBe(0);
    expect(compareDottedVersion("1.8.50-beta", "1.8.50")).toBeNull();
  });

  it("passes when esi-test and preview match", () => {
    const gate = echoVersionGate("1.8.50", "1.8.50");
    expect(gate.ok).toBe(true);
    expect(gate.message).toContain("match");
  });

  it("warns and passes when esi-test is ahead of preview", () => {
    const gate = echoVersionGate("1.8.51", "1.8.50");
    expect(gate.ok).toBe(true);
    expect(gate.message).toContain("ahead of preview");
  });

  it("fails when preview is ahead of esi-test", () => {
    const gate = echoVersionGate("1.8.48", "1.8.50");
    expect(gate.ok).toBe(false);
    expect(gate.message).toContain("ahead of esi-test");
  });

  it("allows preview ahead only with the override flag", () => {
    const gate = echoVersionGate("1.8.48", "1.8.50", { allowPreviewAhead: true });
    expect(gate.ok).toBe(true);
  });
});
