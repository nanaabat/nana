import { describe, expect, it } from "vitest";
import {
  normalizeVaultHubTab,
  openHostFromSheetName,
  primaryOpenActions,
  productRoleLabel,
  sheetCountCopy,
  sheetKindFromExt,
  shortenVaultId,
  vaultRoleSentence,
} from "@/lib/projects/vault-hub";
import {
  assertCloneTargetEmpty,
  assertFolderVaultBind,
  rhinoConnectRequiresSavedDocument,
  rhinoFileInsideLinkedFolder,
  rhinoOutsideFolderCopy,
  uniqueCloneDirName,
  vaultCloneDirName,
  vaultTitleFromFolder,
} from "@/lib/projects/start-paths";
import {
  CRITIC_SEAL_DENIED,
  CONTRIBUTOR_MAIN_DENIED,
  gosCollaboratorLaneKey,
  resolveSealLane,
  sealSentence,
} from "@/lib/gos/collab-seal";
import {
  encodePinupBranch,
  findOpenPinupForSheetLane,
  foldCopy,
  foldHumanRequired,
  namedSealRequired,
  parsePinupBranch,
  pinupApprovalsStale,
  pinupIsStale,
} from "@/lib/projects/pinup";
import { summarizeVaultSheets } from "@/lib/projects/vault-sheets";
import { mapSheetLooks, mappingLine, SHEET_SYNC_COPY } from "@/lib/projects/sheet-mapping";
import type { GosMoment } from "@/lib/gos/types";

describe("vault hub chrome", () => {
  it("maps GitHub leftover tabs off the designer hub", () => {
    expect(normalizeVaultHubTab("code")).toBe("sheets");
    expect(normalizeVaultHubTab("pull_requests")).toBe("office_hours");
    expect(normalizeVaultHubTab("issues")).toBe("chronicle");
    expect(normalizeVaultHubTab("actions")).toBe("chronicle");
    expect(normalizeVaultHubTab("pinups")).toBe("pinups");
    expect(normalizeVaultHubTab("reviews")).toBe("office_hours");
    expect(normalizeVaultHubTab("critics")).toBe("crit");
    expect(normalizeVaultHubTab("checks")).toBe("checks");
    expect(normalizeVaultHubTab(null)).toBe("chronicle");
  });

  it("shortens vault ids like Desk About", () => {
    expect(shortenVaultId("ddc8d8f0-98d74e-aabbcc")).toMatch(/\.\./);
  });

  it("names Contributor and Reviewer", () => {
    expect(productRoleLabel("contributor")).toBe("Contributor");
    expect(productRoleLabel("reviewer")).toBe("Reviewer");
    expect(vaultRoleSentence("reviewer")).toMatch(/do not Seal/i);
    expect(vaultRoleSentence("contributor")).toMatch(/cannot overwrite main/i);
  });

  it("always names sheets including n=1", () => {
    expect(sheetCountCopy(0)).toMatch(/No sheets yet/);
    expect(sheetCountCopy(1)).toBe("1 sheet");
    expect(sheetCountCopy(2)).toBe("2 sheets");
  });

  it("hides Rhino as primary Open when the sheet is not Rhino", () => {
    expect(openHostFromSheetName("boards.indd")).toBe("indesign");
    expect(openHostFromSheetName("diagrams.ai")).toBe("illustrator");
    expect(openHostFromSheetName("building.3dm")).toBe("rhino");
    const ai = primaryOpenActions({ sheetKey: "diagrams.ai", includeDesktop: true });
    expect(ai.some((a) => a.host === "rhino")).toBe(false);
    expect(ai.some((a) => a.host === "illustrator")).toBe(true);
  });

  it("differentiates mixed file kinds", () => {
    expect(sheetKindFromExt("building.3dm")).toBe("model_3d");
    expect(sheetKindFromExt("diagrams.ai")).toBe("diagram");
    expect(sheetKindFromExt("boards.indd")).toBe("layout");
  });
});

describe("start paths", () => {
  it("defaults vault title to folder name", () => {
    expect(vaultTitleFromFolder("C:\\\\work\\\\competition-studio")).toBe("competition-studio");
    expect(vaultTitleFromFolder("/home/a/competition-studio/")).toBe("competition-studio");
  });

  it("defaults clone dir to slug", () => {
    expect(vaultCloneDirName({ slug: "competition-studio", vaultId: "aaaaaaaa-bbbb" })).toBe(
      "competition-studio"
    );
    expect(vaultCloneDirName({ title: "Untitled vault", vaultId: "aaaaaaaa-bbbb-cccc" })).toBe(
      "vault-aaaaaaaa"
    );
  });

  it("refuses binding a folder that belongs to another vault", () => {
    const bad = assertFolderVaultBind({
      folderVaultId: "vault-a",
      targetVaultId: "vault-b",
    });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.code).toBe("GOS_FOREIGN_VAULT");
    expect(assertFolderVaultBind({ folderVaultId: "vault-a", targetVaultId: "vault-a" }).ok).toBe(true);
  });

  it("refuses clone into a dirty folder", () => {
    const r = assertCloneTargetEmpty(["diagrams.ai"]);
    expect(r.ok).toBe(false);
    expect(assertCloneTargetEmpty([]).ok).toBe(true);
  });

  it("does not smash duplicate titles into one clone dir", () => {
    expect(uniqueCloneDirName("studio", ["studio"])).toBe("studio-2");
    expect(uniqueCloneDirName("studio", ["studio", "studio-2"])).toBe("studio-3");
  });

  it("refuses unsaved Rhino Connect", () => {
    expect(rhinoConnectRequiresSavedDocument(null).ok).toBe(false);
    expect(rhinoConnectRequiresSavedDocument("Untitled.3dm").ok).toBe(false);
    expect(rhinoConnectRequiresSavedDocument("C:\\\\work\\\\building.3dm").ok).toBe(true);
  });

  it("warns when the Rhino file sits outside the linked folder", () => {
    expect(
      rhinoFileInsideLinkedFolder("C:\\\\other\\\\building.3dm", "C:\\\\work\\\\competition-studio")
    ).toBe(false);
    expect(
      rhinoFileInsideLinkedFolder(
        "C:\\\\work\\\\competition-studio\\\\building.3dm",
        "C:\\\\work\\\\competition-studio"
      )
    ).toBe(true);
    expect(rhinoOutsideFolderCopy()).toMatch(/outside the linked folder/i);
  });
});

describe("GOS Seal collab lanes", () => {
  const user = "11111111-2222-3333-4444-555555555555";

  it("blocks contributor Seal on main with open-a-lane copy", () => {
    const r = resolveSealLane({ role: "contributor", requestedLaneKey: "main", actorUserId: user });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error).toBe(CONTRIBUTOR_MAIN_DENIED);
      expect(r.status).toBe(403);
    }
    const lane = resolveSealLane({ role: "contributor", requestedLaneKey: "studio-b", actorUserId: user });
    expect(lane.ok).toBe(true);
    if (lane.ok) expect(lane.lane_key).toBe("studio-b");
  });

  it("blocks critic Seal", () => {
    const r = resolveSealLane({ role: "reviewer", actorUserId: user });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error).toBe(CRITIC_SEAL_DENIED);
      expect(r.status).toBe(403);
    }
  });

  it("lets owner Seal to main", () => {
    const r = resolveSealLane({ role: "owner", requestedLaneKey: "main", actorUserId: user });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.lane_key).toBe("main");
  });

  it("writes a Seal sentence that names the sheet and lane", () => {
    const lane = gosCollaboratorLaneKey(user);
    expect(
      sealSentence({
        role: "contributor",
        sheetKey: "diagrams.ai",
        laneKey: lane,
      })
    ).toMatch(/Sheet diagrams\.ai/);
  });
});

describe("Pinup lifecycle", () => {
  it("encodes one Pinup per sheet+lane", () => {
    const b = encodePinupBranch("diagrams.ai", "collab-abc");
    expect(parsePinupBranch(b)).toEqual({ sheet_key: "diagrams.ai", lane_key: "collab-abc" });
    const open = findOpenPinupForSheetLane(
      [
        { status: "open", source_branch: b },
        { status: "folded", source_branch: b },
      ],
      "diagrams.ai",
      "collab-abc"
    );
    expect(open?.status).toBe("open");
  });

  it("requires a named Seal", () => {
    expect(namedSealRequired("")).toBe(false);
    expect(namedSealRequired("Friday massing")).toBe(true);
  });

  it("marks stale when main moved on that sheet", () => {
    expect(pinupIsStale({ target_moment_id: "m1", current_main_moment_id: "m2" })).toBe(true);
    expect(pinupIsStale({ target_moment_id: "m1", current_main_moment_id: "m1" })).toBe(false);
  });

  it("dismisses critic approve when the Pinup tip moves", () => {
    expect(pinupApprovalsStale({ reviewed_source_head: "s1", current_source_head: "s2" })).toBe(true);
  });

  it("requires host Fold for Rhino and file Fold for Illustrator", () => {
    expect(foldHumanRequired("building.3dm")).toBe(true);
    expect(foldCopy("building.3dm").host).toBe("rhino");
    expect(foldCopy("diagrams.ai").host).toBe("file");
    expect(foldCopy("diagrams.ai").message).toMatch(/Pull/);
  });
});

describe("vault sheet summary", () => {
  const hash = "a".repeat(64);
  function moment(partial: Partial<GosMoment> & Pick<GosMoment, "id" | "sheet_key" | "lane_key">): GosMoment {
    return {
      vault_id: "v",
      created_by: "u",
      parent_moment_id: null,
      label: "tip",
      mode: "sheet_file",
      manifest: {
        schema: "gos_sheet_manifest_v1",
        sheet_key: partial.sheet_key,
        original_filename: partial.sheet_key,
        ext: ".bin",
        total_size: 1,
        chunk_size: null,
        hash_algo: "sha256",
        file_blob_hash: hash,
        chunks: [{ index: 0, blob_hash: hash, byte_size: 1, kind: "sheet_whole" }],
      },
      created_at: "2026-08-19T00:00:00.000Z",
      ...partial,
    };
  }

  it("lists one sheet when n=1 and keeps mixed types distinct", () => {
    const one = summarizeVaultSheets([moment({ id: "1", sheet_key: "building.3dm", lane_key: "main" })]);
    expect(one).toHaveLength(1);
    expect(one[0].sheet_key).toBe("building.3dm");
    expect(one[0].kind).toBe("model_3d");
    expect(one[0].open_host).toBe("rhino");

    const mixed = summarizeVaultSheets([
      moment({ id: "1", sheet_key: "building.3dm", lane_key: "main" }),
      moment({ id: "2", sheet_key: "diagrams.ai", lane_key: "main", created_at: "2026-08-19T01:00:00.000Z" }),
    ]);
    expect(mixed.map((r) => r.sheet_key)).toEqual(["building.3dm", "diagrams.ai"]);
    expect(mixed[1].open_host).toBe("illustrator");
  });
});

describe("sheet mapping looks", () => {
  it("maps illustrator to a same-name jpeg and rhino to seal viewport", () => {
    const keys = ["building.3dm", "boards.ai", "boards.jpg", "pack.indd", "pack.pdf"];
    const rhino = mapSheetLooks("building.3dm", keys);
    expect(rhino.look_kind).toBe("seal_viewport");
    expect(mappingLine(rhino)).toMatch(/Seal viewport/);
    const ai = mapSheetLooks("boards.ai", keys);
    expect(ai.look_kind).toBe("still");
    expect(ai.look_sheet).toBe("boards.jpg");
    expect(ai.look_label).toMatch(/produces boards\.jpg/);
    const pack = mapSheetLooks("pack.indd", keys);
    expect(pack.look_kind).toBe("document");
    expect(pack.look_sheet).toBe("pack.pdf");
    const fromRhino = mapSheetLooks("building.ai", ["building.3dm", "building.ai", "building.png"]);
    expect(fromRhino.started_from).toBe("building.3dm");
    expect(fromRhino.look_sheet).toBe("building.png");
    expect(SHEET_SYNC_COPY).toMatch(/100 copies/);
  });
});
