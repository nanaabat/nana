import { describe, expect, it } from "vitest";
import {
  buildGosCollabStamp,
  buildSealResponse,
  CRITIC_SEAL_DENIED,
  gosCollaboratorLaneKey,
  normalizeSealKind,
  resolveSealLane,
  sealSentence,
} from "@/lib/gos/collab-seal";
import { buildGosSheetManifest } from "@/lib/gos/moment-store";
import {
  canCritiquePinup,
  canGosSealVault,
  canMergePr,
  canOpenPr,
  canReadProject,
} from "@/lib/projects/vault-membership";
import {
  foldButtonCopy,
  foldHumanRequired,
  pinupListLine,
  pinupAgeCopy,
} from "@/lib/projects/pinup";
import { overviewNextAction, productRoleLabel, vaultRoleSentence } from "@/lib/projects/vault-hub";
import {
  FORK_COPY,
  KNIFE_COPY,
  OPEN_VAULT_COPY,
  PINUP_VS_ZIP_COPY,
  inviteRoleHint,
  sameVaultIdCopy,
  vaultStartVerbCopy,
} from "@/lib/projects/vault-vocab";
import { vaultActivityBody, vaultActivityRecipients } from "@/lib/projects/vault-activity";
import { GOS_VAULT_COPY } from "@/lib/copy/gos-vault";

describe("slice 1 open vault", () => {
  it("keeps invitee on the same vault_id", () => {
    expect(sameVaultIdCopy("vault-abc")).toMatch(/Same vault_id vault-abc/);
    expect(vaultStartVerbCopy("open")).toBe(OPEN_VAULT_COPY);
    expect(OPEN_VAULT_COPY).toMatch(/Do not Fork to start/);
  });

  it("two-account: member can read; revoke is none", () => {
    expect(canReadProject("contributor")).toBe(true);
    expect(canReadProject("reviewer")).toBe(true);
    expect(canReadProject("none")).toBe(false);
    expect(canGosSealVault("none")).toBe(false);
  });
});

describe("slice 2 roles", () => {
  it("shows Contributor and Reviewer and invite hint", () => {
    expect(productRoleLabel("contributor")).toBe("Contributor");
    expect(productRoleLabel("reviewer")).toBe("Reviewer");
    expect(inviteRoleHint()).toMatch(/Contributor/);
    expect(inviteRoleHint()).toMatch(/Owner Folds/);
    expect(GOS_VAULT_COPY.inviteHint).toMatch(/Contributors/);
    expect(GOS_VAULT_COPY.inviteHint).toMatch(/Owner Folds/);
  });

  it("blocks reviewer/viewer Seal and contributor silent main", () => {
    const uid = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
    const critic = resolveSealLane({ role: "reviewer", actorUserId: uid });
    expect(critic.ok).toBe(false);
    if (!critic.ok) expect(critic.error).toBe(CRITIC_SEAL_DENIED);
    expect(canGosSealVault("viewer")).toBe(false);
    const collab = resolveSealLane({ role: "contributor", requestedLaneKey: "main", actorUserId: uid });
    expect(collab.ok).toBe(false);
    if (!collab.ok) expect(collab.error).toMatch(/Open a lane or Knife/);
  });

  it("authz: critic cannot Pin up; viewer cannot critique; collaborator cannot Fold", () => {
    expect(canOpenPr("reviewer")).toBe(false);
    expect(canCritiquePinup("reviewer")).toBe(true);
    expect(canCritiquePinup("viewer")).toBe(false);
    expect(canMergePr("contributor")).toBe(false);
    expect(canMergePr("owner")).toBe(true);
  });
});

describe("slice 3 GOS Seal contract", () => {
  const hash = "a".repeat(64);
  const stamp = buildGosCollabStamp({
    role: "contributor",
    tool: "rhino",
    sealKind: "work",
    pinupId: null,
  });

  it("stamps actor_role_at_seal collaborator not contributor", () => {
    expect(stamp.actor_role_at_seal).toBe("collaborator");
    expect(stamp.schema).toBe("gos_collab_v1");
  });

  it("maps Echo kind review to pinup_tip", () => {
    expect(normalizeSealKind("review")).toBe("pinup_tip");
    expect(normalizeSealKind("pinup_tip")).toBe("pinup_tip");
    expect(normalizeSealKind("zip_fold")).toBe("zip_fold");
    expect(normalizeSealKind("work")).toBe("work");
  });

  it("preserves collab stamp on the moment-store sheet manifest", () => {
    const m = buildGosSheetManifest({
      sheet_key: "building.3dm",
      original_filename: "building.3dm",
      total_size: 1,
      chunk_size: null,
      file_blob_hash: hash,
      chunks: [{ index: 0, blob_hash: hash, byte_size: 1, kind: "sheet_whole" }],
      collab: stamp,
    });
    expect(m.collab?.actor_role_at_seal).toBe("collaborator");
    expect(m.collab?.seal_kind).toBe("work");
  });

  it("Seal response names moment_id, lane, role, kind, sentence", () => {
    const uid = "bbbbbbbb-1111-2222-3333-444444444444";
    const lane = gosCollaboratorLaneKey(uid);
    const res = buildSealResponse({
      momentId: "mom-1",
      sheetKey: "building.3dm",
      laneKey: lane,
      parentMomentId: "mom-0",
      actorRoleAtSeal: "collaborator",
      sealKind: "work",
      concurrent: false,
      yourLaneKey: lane,
      mainHeadId: "main-1",
      pinupId: null,
      role: "contributor",
    });
    expect(res.ok).toBe(true);
    expect(res.moment_id).toBe("mom-1");
    expect(res.sheet_key).toBe("building.3dm");
    expect(res.lane_key).toBe(lane);
    expect(res.parent_moment_id).toBe("mom-0");
    expect(res.actor_role_at_seal).toBe("collaborator");
    expect(res.seal_kind).toBe("work");
    expect(res.your_lane_key).toBe(lane);
    expect(res.main_head_id).toBe("main-1");
    expect(String(res.sentence)).toMatch(/Main is unchanged/);
    expect(sealSentence({ role: "contributor", sheetKey: "building.3dm", laneKey: lane })).toMatch(
      /your lane/
    );
  });
});

describe("slice 4 pinups list/detail copy", () => {
  it("lists title, lane to main, status, critiques, age", () => {
    const line = pinupListLine({
      title: "Canopy",
      source_lane_key: "collab-maya",
      target_lane_key: "main",
      status: "open",
      critic_count: 2,
      created_at: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
    });
    expect(line).toMatch(/Canopy/);
    expect(line).toMatch(/collab-maya → main/);
    expect(line).toMatch(/Open/);
    expect(line).toMatch(/2 critiques/);
    expect(line).toMatch(/h ago/);
    expect(pinupAgeCopy(new Date().toISOString())).toBe("just now");
  });

  it("overview CTA by role", () => {
    expect(overviewNextAction("contributor")).toMatch(/Office Hours/);
    expect(overviewNextAction("reviewer")).toMatch(/Open Office Hours/);
    expect(overviewNextAction("owner")).toMatch(/Zip inbox/);
    expect(vaultRoleSentence("reviewer")).toMatch(/do not Seal/);
  });
});

describe("slice 5 fold to main", () => {
  it("requires host Zip for CAD; Mode B file fold for illustrator", () => {
    expect(foldHumanRequired("building.3dm")).toBe(true);
    expect(foldHumanRequired("site.dwg")).toBe(true);
    expect(foldButtonCopy("building.3dm").primary).toMatch(/Fold in Rhino/);
    expect(foldButtonCopy("diagrams.ai").primary).toBe("Fold to main");
    expect(foldButtonCopy("diagrams.ai").secondary).toMatch(/no plugin/);
  });

  it("collaborator cannot Fold; maintainer can", () => {
    expect(canMergePr("contributor")).toBe(false);
    expect(canMergePr("reviewer")).toBe(false);
    expect(canMergePr("maintainer")).toBe(true);
  });

  it("zip_fold is a Seal kind", () => {
    expect(normalizeSealKind("zip_fold")).toBe("zip_fold");
    const stamp = buildGosCollabStamp({ role: "owner", sealKind: "zip_fold", pinupId: "p1" });
    expect(stamp.seal_kind).toBe("zip_fold");
    expect(stamp.pinup_id).toBe("p1");
  });
});

describe("slice 6 knife fork open + activity", () => {
  it("does not mix Knife, Fork, and Open vault", () => {
    expect(KNIFE_COPY).toMatch(/Not a Pinup/);
    expect(KNIFE_COPY).toMatch(/Not a Fork/);
    expect(FORK_COPY).toMatch(/new vault/);
    expect(PINUP_VS_ZIP_COPY).toMatch(/Zip inbox/);
    expect(vaultStartVerbCopy("knife")).toBe(KNIFE_COPY);
    expect(vaultStartVerbCopy("fork")).toBe(FORK_COPY);
  });

  it("notifies invitee on add, critics on Pinup, author on critique and fold", () => {
    expect(vaultActivityBody("member_added", { vaultTitle: "Studio", actorLabel: "Alex" })).toMatch(
      /added you to Studio/
    );
    expect(vaultActivityRecipients("member_added", { actorId: "a", inviteeId: "b" })).toEqual(["b"]);
    expect(
      vaultActivityRecipients("pinup_opened", {
        actorId: "b",
        ownerId: "a",
        criticIds: ["e"],
        maintainerIds: ["m"],
      })
    ).toEqual(["a", "m", "e"]);
    expect(
      vaultActivityRecipients("critique_left", { actorId: "e", pinupAuthorId: "b", ownerId: "a" })
    ).toEqual(["b", "a"]);
    expect(
      vaultActivityRecipients("pinup_folded", { actorId: "a", pinupAuthorId: "b", ownerId: "a" })
    ).toEqual(["b"]);
  });
});
