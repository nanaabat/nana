import { describe, expect, test } from "vitest";
import { buildDeterministicLayout } from "@/lib/import/workspace-layout";

describe("deterministic workspace layout", () => {
  test("builds stable workspace paths", () => {
    const rows = buildDeterministicLayout({
      projectTitle: "My Project",
      stateLabel: "Intent-123",
      files: [
        {
          relative_path: "A/site.3dm",
          filename: "site.3dm",
          extension: ".3dm",
          lane: "model",
          confidence: 0.9,
          reasons: ["extension"],
        },
      ],
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].target).toContain("workspace/my-project/intent-123/model/");
  });
});
