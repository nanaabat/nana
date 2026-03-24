import { describe, expect, test } from "vitest";
import { validateAnchorSidecar } from "@/lib/import/anchor-sidecar";

describe("anchor sidecar validation", () => {
  test("requires fields for model lane", () => {
    const r = validateAnchorSidecar("model", { units: "m" });
    expect(r.ok).toBe(false);
    expect(r.missing).toContain("bbox");
  });

  test("passes non-model lanes without strict requirement", () => {
    const r = validateAnchorSidecar("presentation", null);
    expect(r.ok).toBe(true);
  });
});
