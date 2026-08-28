import { describe, expect, it } from "vitest";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import type { GosMoment } from "@/lib/gos/types";
import { GOS_LANE_MAIN } from "@/lib/gos/types";
import {
  buildVaultSheetRows,
  defaultSheetKeyForVault,
  ensureDefaultSheetHint,
  mergeSheetHintMaps,
  sheetHintsFromChronicleFrames,
  sheetHintsFromOooPayloads,
} from "@/lib/projects/vault-sheet-infer";
import { resolveVaultHubDefaultTab } from "@/lib/projects/vault-hub";

function frame(partial: Partial<PublicChronicleFrame> & { stateId: string; label: string }): PublicChronicleFrame {
  return {
    previewUrl: null,
    previewKind: "none",
    createdAt: "2026-01-01T00:00:00.000Z",
    index: 0,
    ...partial,
  };
}

function gosMoment(sheet_key: string, label: string): GosMoment {
  return {
    id: `m-${sheet_key}`,
    vault_id: "vault-1",
    sheet_key,
    lane_key: GOS_LANE_MAIN,
    created_at: "2026-01-02T00:00:00.000Z",
    created_by: "user-1",
    manifest: { host_tool: "rhino" },
    label,
  } as GosMoment;
}

describe("vault sheet infer", () => {
  it("derives default sheet key from slug or title", () => {
    expect(defaultSheetKeyForVault({ title: "LAD", slug: "lad" })).toBe("lad.3dm");
    expect(defaultSheetKeyForVault({ title: "Site Model", slug: "site-model" })).toBe("site-model.3dm");
    expect(defaultSheetKeyForVault({ title: "X", slug: "x", tipFilename: "Tower.rvt" })).toBe("Tower.rvt");
  });

  it("collects sheet keys from Chronicle frames", () => {
    const hints = sheetHintsFromChronicleFrames([
      frame({ stateId: "s1", label: "V01", filename: "lad.3dm", createdAt: "2026-01-01T00:00:00.000Z" }),
      frame({ stateId: "s2", label: "V02", filename: "lad.3dm", createdAt: "2026-01-02T00:00:00.000Z" }),
      frame({ stateId: "s3", label: "V03", filename: "site-plan.dwg", createdAt: "2026-01-03T00:00:00.000Z" }),
    ]);
    expect(hints.size).toBe(2);
    expect(hints.get("lad.3dm")?.moment_count).toBe(2);
    expect(hints.get("site-plan.dwg")?.latest_label).toBe("V03");
  });

  it("merges OOO payload hints with Chronicle", () => {
    const fromChronicle = sheetHintsFromChronicleFrames([
      frame({ stateId: "s1", label: "V01", filename: "lad.3dm" }),
    ]);
    const fromOoo = sheetHintsFromOooPayloads([
      {
        happened_at: "2026-01-04T00:00:00.000Z",
        change_unit_label: "V04",
        source_tool: "rhino",
        payload: { sheet_key: "lad.3dm" },
      },
      {
        happened_at: "2026-01-05T00:00:00.000Z",
        payload: { filename: "facade.ai" },
      },
    ]);
    const merged = mergeSheetHintMaps(fromChronicle, fromOoo);
    expect(merged.get("lad.3dm")?.moment_count).toBe(2);
    expect(merged.get("facade.ai")?.moment_count).toBe(1);
  });

  it("builds rows from GOS moments and adds OOO-only sheets", () => {
    const gosMoments = [gosMoment("lad.3dm", "Seal 1")];
    const oooHints = sheetHintsFromChronicleFrames([
      frame({ stateId: "s1", label: "V01", filename: "facade.ai", tool: "illustrator" }),
    ]);
    const rows = buildVaultSheetRows({ gosMoments, oooHints });
    expect(rows.map((r) => r.sheet_key).sort()).toEqual(["facade.ai", "lad.3dm"]);
    expect(rows.find((r) => r.sheet_key === "lad.3dm")?.main_tip_label).toBe("Seal 1");
    expect(rows.find((r) => r.sheet_key === "facade.ai")?.open_host).toBe("illustrator");
  });

  it("synthesizes a default sheet when history has no filenames", () => {
    const frames = [
      frame({ stateId: "s1", label: "V01", createdAt: "2026-01-01T00:00:00.000Z" }),
      frame({ stateId: "s2", label: "V02", createdAt: "2026-01-02T00:00:00.000Z" }),
    ];
    const hints = ensureDefaultSheetHint(frames, new Map(), "lad.3dm");
    expect(hints.size).toBe(1);
    expect(hints.get("lad.3dm")?.moment_count).toBe(2);
    expect(hints.get("lad.3dm")?.latest_label).toBe("V02");
  });

  it("defaults hub tab to Chronicle when history or sheets exist", () => {
    expect(resolveVaultHubDefaultTab({ sheetsCount: 0, hasHistory: true })).toBe("chronicle");
    expect(resolveVaultHubDefaultTab({ sheetsCount: 2, hasHistory: false })).toBe("chronicle");
    expect(resolveVaultHubDefaultTab({ sheetsCount: 0, hasHistory: false })).toBe("sheets");
  });
});
