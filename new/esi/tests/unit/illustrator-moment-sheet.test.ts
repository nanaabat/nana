import { describe, expect, it } from "vitest";
import { chronicleIngestRowForMoment } from "@/lib/db/ooo-chronicle-bridge";

describe("illustrator moment chronicle row", () => {
  it("stamps the .ai sheet and illustrator host instead of a Rhino fallback", () => {
    const row = chronicleIngestRowForMoment({
      id: "",
      vault_id: "vault-1",
      record_id: "rec-1",
      timeline_id: "tl_main",
      label: "Draw: path",
      actor: "illustrator-user",
      command: "Draw",
      branch_label: null,
      recorded_at: "2026-09-27T00:00:00.000Z",
      host_tool: "illustrator",
      sheet_key: "poster.ai",
      filename: "poster.ai",
    });
    expect(row.source_tool).toBe("illustrator");
    expect(row.payload).toMatchObject({
      host_tool: "illustrator",
      sheet_key: "poster.ai",
      filename: "poster.ai",
      record_id: "rec-1",
    });
  });
});
