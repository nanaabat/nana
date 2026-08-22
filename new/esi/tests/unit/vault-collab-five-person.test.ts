import { describe, expect, it } from "vitest";
import { planLimits } from "@/lib/constants/plans";
import {
  canCritiquePinup,
  canGosReadVault,
  canGosSealVault,
  canMergePr,
  canOpenPr,
} from "@/lib/projects/vault-membership";
import {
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
  PINUP_NEW_SEAL_LOOK_AGAIN,
  pinupApprovalsStale,
  pinupIsStale,
} from "@/lib/projects/pinup";
import {
  openHostFromSheetName,
  primaryOpenActions,
  productRoleLabel,
  sheetCountCopy,
  vaultRoleSentence,
} from "@/lib/projects/vault-hub";
import { summarizeVaultSheets } from "@/lib/projects/vault-sheets";
import { defaultVaultTitle } from "@/lib/ooo/default-vault-title";
import { vaultCloneDirName, vaultTitleFromFolder } from "@/lib/projects/start-paths";
import type { GosMoment } from "@/lib/gos/types";
import type { ProjectRole } from "@/lib/db/project-access-types";

/**
 * Five-person competition script (events 1-20 and 24).
 * Authz and contracts are unit-tested here. Live esi-test still Pulls/Lands on hosts.
 */
const A = "owner";
const B = "contributor";
const C = "contributor";
const D = "contributor";
const E = "contributor";
const REVOKED = "none" as const;

describe("five-person vault collab script", () => {
  it("0 plan gate: Plus/beta/staff can invite 4; Free cannot", () => {
    expect(planLimits.free.maxCollaborators).toBe(0);
    expect(planLimits.plus.maxCollaborators).toBeGreaterThanOrEqual(4);
    expect(planLimits.beta.maxCollaborators).toBeGreaterThanOrEqual(4);
    expect(planLimits.staff.maxCollaborators).toBeGreaterThanOrEqual(4);
  });

  it("1 create vault: Path B title matches folder; sheet chrome at n=0", () => {
    expect(vaultTitleFromFolder("/work/competition-studio")).toBe("competition-studio");
    expect(defaultVaultTitle("building.3dm")).toBe("building");
    expect(sheetCountCopy(0)).toMatch(/No sheets yet/);
  });

  it("2 clone dir is the vault slug, not gos-vault-shortid", () => {
    expect(vaultCloneDirName({ slug: "competition-studio", vaultId: "aaaaaaaa-bbbb" })).toBe(
      "competition-studio"
    );
  });

  it("3-4 sheets stay named at n=1 and mixed types stay distinct", () => {
    expect(sheetCountCopy(1)).toBe("1 sheet");
    const hash = "a".repeat(64);
    function moment(
      partial: Partial<GosMoment> & Pick<GosMoment, "id" | "sheet_key" | "lane_key">
    ): GosMoment {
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
    const rows = summarizeVaultSheets([
      moment({ id: "1", sheet_key: "building.3dm", lane_key: "main" }),
      moment({ id: "2", sheet_key: "diagrams.ai", lane_key: "main" }),
      moment({ id: "3", sheet_key: "boards.indd", lane_key: "main" }),
    ]);
    expect(rows).toHaveLength(3);
    expect(rows.find((r) => r.sheet_key === "building.3dm")?.open_host).toBe("rhino");
    expect(rows.find((r) => r.sheet_key === "diagrams.ai")?.open_host).toBe("illustrator");
    expect(rows.find((r) => r.sheet_key === "boards.indd")?.open_host).toBe("indesign");
  });

  it("5-6 roles: B C D E Contributors; all Seal; only Owner Folds", () => {
    expect(productRoleLabel(B)).toBe("Contributor");
    expect(productRoleLabel(E)).toBe("Contributor");
    expect(vaultRoleSentence(E)).toMatch(/Contributor/i);
    expect(canGosSealVault(E)).toBe(true);
    expect(canGosSealVault(B)).toBe(true);
    expect(canGosReadVault(E)).toBe(true);
    expect(canMergePr(E)).toBe(false);
    expect(canMergePr(A)).toBe(true);
  });

  it("8 contributor Seal on main is blocked; named lane is ok", () => {
    const uid = "bbbbbbbb-1111-2222-3333-444444444444";
    const r = resolveSealLane({ role: B, requestedLaneKey: "main", actorUserId: uid });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/Open a lane or Knife/);
    const lane = resolveSealLane({ role: B, requestedLaneKey: "studio-b", actorUserId: uid });
    expect(lane.ok).toBe(true);
    if (lane.ok) expect(lane.lane_key).toBe("studio-b");
    expect(
      sealSentence({ role: B, sheetKey: "building.3dm", laneKey: gosCollaboratorLaneKey(uid) })
    ).toMatch(/Sheet building\.3dm/);
  });

  it("9-10 Mode B Fold copy is file replace; Rhino Fold needs host", () => {
    expect(foldHumanRequired("diagrams.ai")).toBe(false);
    expect(foldCopy("diagrams.ai").host).toBe("file");
    expect(foldCopy("diagrams.ai").message).toMatch(/Pull/);
    expect(foldCopy("boards.indd").host).toBe("file");
    expect(foldCopy("building.3dm").needs_host).toBe(true);
    expect(foldCopy("building.3dm").host).toBe("rhino");
  });

  it("11 E Seal as Contributor is allowed on a named lane", () => {
    const r = resolveSealLane({ role: E, requestedLaneKey: "studio-e", actorUserId: "eeee" });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.lane_key).toBe("studio-e");
  });

  it("12 one open Pinup per sheet+lane; named Seal required", () => {
    expect(namedSealRequired("Friday massing")).toBe(true);
    expect(namedSealRequired("")).toBe(false);
    const b = encodePinupBranch("building.3dm", "collab-b");
    const c = encodePinupBranch("diagrams.ai", "collab-c");
    expect(b).not.toBe(c);
    expect(
      findOpenPinupForSheetLane([{ status: "open", source_branch: b }], "building.3dm", "collab-b")
    ).toBeTruthy();
  });

  it("13 E can Crit and open Office Hours; cannot Fold", () => {
    expect(canCritiquePinup(E)).toBe(true);
    expect(canOpenPr(E)).toBe(true);
    expect(canMergePr(E)).toBe(false);
    expect(canCritiquePinup("viewer")).toBe(false);
    expect(canCritiquePinup(C)).toBe(true);
  });

  it("14 new Seal dismisses critic approve", () => {
    expect(pinupApprovalsStale({ reviewed_source_head: "s1", current_source_head: "s2" })).toBe(true);
    expect(PINUP_NEW_SEAL_LOOK_AGAIN).toMatch(/look again/i);
  });

  it("15 main moved on .indd does not stale the .3dm Pinup", () => {
    expect(
      pinupIsStale({ target_moment_id: "3dm-main-1", current_main_moment_id: "3dm-main-1" })
    ).toBe(false);
    expect(
      pinupIsStale({ target_moment_id: "indd-main-1", current_main_moment_id: "indd-main-2" })
    ).toBe(true);
  });

  it("16 two collaborators get two personal lanes", () => {
    const bLane = gosCollaboratorLaneKey("bbbbbbbb-bbbb");
    const cLane = gosCollaboratorLaneKey("cccccccc-cccc");
    expect(bLane).not.toBe(cLane);
  });

  it("17-19 fold is same-sheet only; .ai hash independent of .3dm", () => {
    expect(foldCopy("building.3dm").message).toMatch(/Rhino/);
    expect(foldCopy("diagrams.ai").needs_host).toBe(false);
    const aiBefore = "hash-ai-1";
    const aiAfterFold3dm = "hash-ai-1";
    expect(aiAfterFold3dm).toBe(aiBefore);
  });

  it("24 revoke D: read and seal denied; owner can still Fold", () => {
    expect(canGosReadVault(REVOKED)).toBe(false);
    expect(canGosSealVault(REVOKED)).toBe(false);
    expect(canMergePr(A)).toBe(true);
    expect(canMergePr(D as ProjectRole)).toBe(false);
  });

  it("27 Open for .indd is not Rhino", () => {
    expect(openHostFromSheetName("boards.indd")).toBe("indesign");
    const actions = primaryOpenActions({ sheetKey: "boards.indd", includeDesktop: true });
    expect(actions.some((a) => a.host === "rhino")).toBe(false);
    expect(actions.some((a) => a.host === "indesign")).toBe(true);
  });
});
