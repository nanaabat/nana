import { describe, expect, it } from "vitest";
import {
  attachSheetChronicleCovers,
  chronicleViewModeLabel,
  coverPreviewFromFrames,
  framesForSheet,
  framesFromSealMoments,
  momentFrames,
  normalizeChronicleViewMode,
  resolveChronicleViewMode,
  sealFramesForSheet,
  sealTipFrames,
  sealsToChronicleFrames,
  stillFrames,
} from "@/lib/chronicle/vault-chronicle-depths";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import type { EchoSeal } from "@/types/ooo-echo-seal";
import type { OooMoment } from "@/types/ooo-moment";
import type { VaultSheetRow } from "@/lib/projects/vault-sheets";

function frame(partial: Partial<PublicChronicleFrame> & Pick<PublicChronicleFrame, "stateId" | "label">): PublicChronicleFrame {
  return {
    previewUrl: null,
    previewKind: "none",
    createdAt: "2026-09-05T12:00:00.000Z",
    index: 1,
    isLatest: false,
    eventKind: "action",
    ...partial,
  };
}

function sheet(partial: Partial<VaultSheetRow> & Pick<VaultSheetRow, "sheet_key">): VaultSheetRow {
  return {
    sheet_key: partial.sheet_key,
    ext: "3dm",
    kind: "rhino",
    kind_label: "Rhino",
    tool: "rhino",
    open_host: "rhino",
    current_seal_id: null,
    main_tip_id: null,
    main_tip_label: null,
    main_tip_at: null,
    main_actor_id: null,
    current_git_commit: null,
    seal_engine: "ooo",
    lane_keys: ["main"],
    claim: {
      sheet_key: partial.sheet_key,
      claimed: false,
      actor_id: null,
      actor_label: null,
      lane_key: null,
      claimed_at: null,
    },
    pull_required: false,
    ...partial,
  };
}

function seal(partial: Partial<EchoSeal> & Pick<EchoSeal, "id" | "tip_record_id" | "name">): EchoSeal {
  return {
    vault_id: "vault_1",
    timeline_id: "tl_main",
    sheet_id: null,
    sheet_path: null,
    kind: "manual",
    promise: "named_tip",
    span_from_record_id: null,
    span_to_record_id: partial.tip_record_id,
    pin_requested: false,
    pin_status: "esi_only",
    core_marker_id: null,
    note: null,
    actor: null,
    owner_id: null,
    dismissed_at: null,
    promoted_from_kind: null,
    sealed_at: "2026-09-05T12:00:00.000Z",
    updated_at: "2026-09-05T12:00:00.000Z",
    ...partial,
  };
}

function moment(partial: Partial<OooMoment> & Pick<OooMoment, "record_id" | "recorded_at">): OooMoment {
  return {
    id: partial.record_id,
    vault_id: "vault_1",
    timeline_id: "tl_main",
    label: null,
    actor: null,
    command: null,
    branch_label: null,
    ...partial,
  };
}

describe("vault-chronicle-depths", () => {
  const frames: PublicChronicleFrame[] = [
    frame({
      stateId: "m1",
      label: "Extrude",
      filename: "tower.3dm",
      oooEventId: "m1",
      previewUrl: "/p/m1.png",
      previewKind: "image",
    }),
    frame({
      stateId: "s1",
      label: "Seal A",
      filename: "tower.3dm",
      oooEventId: "s1",
      isSealTip: true,
      sealNote: "A",
      previewUrl: "/p/s1.studio.png",
      previewKind: "image",
    }),
    frame({
      stateId: "m2",
      label: "Move",
      filename: "cabin.3dm",
      oooEventId: "m2",
    }),
  ];

  it("framesForSheet filters by sheet filename", () => {
    expect(framesForSheet(frames, "tower.3dm").map((f) => f.stateId)).toEqual(["m1", "s1"]);
    expect(framesForSheet(frames, "cabin.3dm").map((f) => f.stateId)).toEqual(["m2"]);
  });

  it("sealFramesForSheet returns seal tips for the sheet", () => {
    expect(sealFramesForSheet(frames, "tower.3dm").map((f) => f.stateId)).toEqual(["s1"]);
  });

  it("attachSheetChronicleCovers prefers latest seal tip preview", () => {
    const cards = attachSheetChronicleCovers({
      sheets: [sheet({ sheet_key: "tower.3dm" })],
      frames,
      oooVaultId: "vault_1",
    });
    expect(cards[0].cover_preview_url).toBe("/p/s1.studio.png");
    expect(cards[0].seal_count).toBe(1);
    expect(cards[0].moment_count).toBe(2);
    expect(cards[0].ooo_vault_id).toBe("vault_1");
  });

  it("sealsToChronicleFrames and framesFromSealMoments map tip + witness stills", () => {
    const tip = seal({
      id: "seal_1",
      tip_record_id: "s1",
      name: "Seal A",
      note: "A",
      sheet_path: "C:/models/tower.3dm",
    });
    const withMesh = frames.map((item) =>
      item.oooEventId === "s1" || item.oooEventId === "m1"
        ? {
            ...item,
            modelUrl: `/mesh/${item.oooEventId}`,
            modelRefs: [{ url: `/mesh/${item.oooEventId}`, matrix: [1] }],
          }
        : item,
    );
    const seals = sealsToChronicleFrames({
      projectId: "proj",
      seals: [tip],
      existingFrames: withMesh,
    });
    expect(seals[0].isSealTip).toBe(true);
    expect(seals[0].oooEventId).toBe("s1");
    expect(seals[0].previewUrl).toBe("/p/s1.studio.png");
    expect(seals[0].filename).toBe("tower.3dm");
    expect(seals[0].modelUrl).toBe("/mesh/s1");
    expect(seals[0].modelRefs?.[0]?.url).toBe("/mesh/s1");

    const span = framesFromSealMoments({
      projectId: "proj",
      moments: [
        moment({ record_id: "m1", recorded_at: "2026-09-05T11:00:00.000Z", label: "Extrude" }),
        moment({ record_id: "s1", recorded_at: "2026-09-05T12:00:00.000Z", label: "Seal A" }),
      ],
      seal: tip,
      existingFrames: withMesh,
    });
    expect(span.map((f) => f.oooEventId)).toEqual(["m1", "s1"]);
    expect(span[0].modelUrl).toBe("/mesh/m1");
    expect(span[1].modelRefs?.[0]?.url).toBe("/mesh/s1");
    expect(span[1].isSealTip).toBe(true);
  });

  it("coverPreviewFromFrames prefers latest seal tip", () => {
    expect(coverPreviewFromFrames(frames)).toBe("/p/s1.studio.png");
  });

  it("resolveChronicleViewMode maps view + Open Seal drill", () => {
    expect(resolveChronicleViewMode({})).toBe("moments");
    expect(resolveChronicleViewMode({ view: "moments" })).toBe("moments");
    expect(resolveChronicleViewMode({ view: "stills" })).toBe("stills");
    expect(resolveChronicleViewMode({ view: "seal3d" })).toBe("seal3d");
    expect(resolveChronicleViewMode({ view: "screenshots" })).toBe("stills");
    expect(
      resolveChronicleViewMode({
        view: "seals",
        depth: "moments",
        sheet: "tower.3dm",
        seal: "s1",
      }),
    ).toBe("moments");
    expect(resolveChronicleViewMode({ depth: "seals", sheet: "tower.3dm" })).toBe("seals");
    expect(normalizeChronicleViewMode("cad")).toBe("seal3d");
    expect(chronicleViewModeLabel("seal3d")).toBe("Seal CAD");
  });

  it("stillFrames / momentFrames / sealTipFrames filter Dood surfaces", () => {
    expect(stillFrames(frames).map((f) => f.stateId)).toEqual(["m1", "s1"]);
    expect(stillFrames(frames, "cabin.3dm")).toEqual([]);
    expect(momentFrames(frames).map((f) => f.stateId)).toEqual(["m1", "s1", "m2"]);
    expect(sealTipFrames(frames).map((f) => f.stateId)).toEqual(["s1"]);
    expect(sealTipFrames(frames, "tower.3dm").map((f) => f.stateId)).toEqual(["s1"]);
  });
});

describe("strict Seal membership", () => {
  it("does not turn a note or the latest ordinary moment into a Seal", () => {
    const ordinary = [frame({ stateId: "m", label: "Move", filename: "part.3dm", sealNote: "Moved edge" })];
    expect(sealTipFrames(ordinary)).toEqual([]);
    expect(sealFramesForSheet(ordinary, "part.3dm")).toEqual([]);
    expect(momentFrames(ordinary)).toEqual(ordinary);
  });
});
