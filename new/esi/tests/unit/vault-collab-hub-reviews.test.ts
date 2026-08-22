import { describe, expect, it } from "vitest";
import {
  canMergePr,
  canOpenPr,
  canReadProject,
  canReviewPr,
  memberProjectHttpStatus,
  partitionVaultMembership,
} from "@/lib/projects/vault-membership";
import {
  CONTRIBUTOR_MAIN_DENIED,
  CRITIC_SEAL_DENIED,
  resolveSealLane,
} from "@/lib/gos/collab-seal";
import {
  MERGE_TO_MAIN_DENIED,
  OPEN_REVIEW_DENIED,
  mergeApprovalsMet,
  mergeBlockedByDesignChecks,
  reviewListLine,
  reviewMergeCopy,
} from "@/lib/projects/vault-reviews";
import {
  CLONE_COPY,
  FORK_COPY,
  KNIFE_COPY,
  PINUP_VS_ZIP_COPY,
  vaultStartVerbCopy,
} from "@/lib/projects/vault-vocab";
import { vaultActivityBody, vaultActivityHref, vaultActivityRecipients } from "@/lib/projects/vault-activity";
import { canSetMain, canWriteTimeline } from "@/lib/ooo/core-token";
import { licenseRequiresForkAccept } from "@/lib/ooo/fork-package";
import { normalizeVaultHubTab, productRoleLabel } from "@/lib/projects/vault-hub";

describe("slice 1 invitee clone / same vault_id", () => {
  it("lists owned vs shared and keeps collaborators readable until revoke", () => {
    const { owned, shared } = partitionVaultMembership([
      { id: "owner-vault", membership_role: "owner" },
      { id: "shared-vault", membership_role: "contributor" },
    ]);
    expect(owned.map((p) => p.id)).toEqual(["owner-vault"]);
    expect(shared.map((p) => p.id)).toEqual(["shared-vault"]);
    expect(canReadProject("contributor")).toBe(true);
    expect(memberProjectHttpStatus("contributor")).toBe(200);
    expect(memberProjectHttpStatus("none")).toBe(403);
  });

  it("maps Desk/web clone onto Overview, not Fork", () => {
    expect(vaultStartVerbCopy("clone")).toBe(CLONE_COPY);
    expect(CLONE_COPY).toMatch(/same vault_id/);
    expect(CLONE_COPY).toMatch(/Do not Fork to start/);
  });
});

describe("slice 2 honest roles", () => {
  it("blocks contributor main and hides reviewer Seal", () => {
    const main = resolveSealLane({
      role: "contributor",
      requestedLaneKey: "tl_main",
      actorUserId: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
    });
    expect(main.ok).toBe(false);
    if (!main.ok) expect(main.error).toBe(CONTRIBUTOR_MAIN_DENIED);
    const reviewer = resolveSealLane({
      role: "reviewer",
      actorUserId: "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee",
    });
    expect(reviewer.ok).toBe(false);
    if (!reviewer.ok) expect(reviewer.error).toBe(CRITIC_SEAL_DENIED);
    expect(productRoleLabel("contributor")).toBe("Contributor");
    expect(productRoleLabel("reviewer")).toBe("Reviewer");
  });

  it("mirrors MistVaultRoles CanSetMain / CanWriteBranch", () => {
    expect(canSetMain("contributor")).toBe(false);
    expect(canWriteTimeline("contributor", "tl_main")).toBe(false);
    expect(canWriteTimeline("contributor", "tl_studio")).toBe(true);
    expect(canSetMain("reviewer")).toBe(false);
    expect(canWriteTimeline("reviewer", "tl_studio")).toBe(false);
    expect(canSetMain("owner")).toBe(true);
  });
});

describe("slice 3 Reviews panel on PR APIs", () => {
  it("lets contributors open Reviews; viewers cannot; all members list", () => {
    expect(canOpenPr("contributor")).toBe(true);
    expect(canOpenPr("viewer")).toBe(false);
    expect(canOpenPr("reviewer")).toBe(false);
    expect(canReviewPr("reviewer")).toBe(true);
    expect(canReadProject("viewer")).toBe(true);
    expect(OPEN_REVIEW_DENIED).toMatch(/Office Hours/);
    expect(normalizeVaultHubTab("pull_requests")).toBe("office_hours");
    expect(normalizeVaultHubTab("pinups")).toBe("pinups");
  });

  it("lists Reviews as lane to main, not Zip inbox", () => {
    expect(
      reviewListLine({
        title: "Canopy",
        source_branch: "studio-b",
        target_branch: "main",
        status: "open",
      })
    ).toMatch(/Canopy · studio-b → main · Open/);
    expect(PINUP_VS_ZIP_COPY).toMatch(/Zip inbox/);
    expect(PINUP_VS_ZIP_COPY).toMatch(/Pinups/);
  });
});

describe("slice 4 Merge to main", () => {
  it("is maintainer-only and blocks CAD auto-merge", () => {
    expect(canMergePr("contributor")).toBe(false);
    expect(canMergePr("maintainer")).toBe(true);
    expect(MERGE_TO_MAIN_DENIED).toMatch(/Fold to main/);
    expect(reviewMergeCopy("building.3dm").human_required).toBe(true);
    expect(reviewMergeCopy("building.3dm").message).toMatch(/Marriage \/ Zip/);
    const blocked = mergeBlockedByDesignChecks([
      { check_name: "format_capability_gate", status: "fail", severity: "error" },
    ]);
    expect(blocked.blocked).toBe(true);
    expect(blocked.human_required).toBe(true);
    expect(mergeApprovalsMet(0, 1)).toBe(false);
    expect(mergeApprovalsMet(1, 1)).toBe(true);
  });
});

describe("slice 5 Clone vs Knife vs Fork", () => {
  it("keeps invitees off Fork-by-accident", () => {
    expect(CLONE_COPY).toMatch(/same vault_id/);
    expect(KNIFE_COPY).toMatch(/stays in this vault/);
    expect(KNIFE_COPY).not.toMatch(/new vault/);
    expect(FORK_COPY).toMatch(/new vault/);
    expect(FORK_COPY).toMatch(/Zip/);
    expect(vaultStartVerbCopy("knife")).toBe(KNIFE_COPY);
    expect(licenseRequiresForkAccept("cc-by-4.0")).toBe(true);
    expect(licenseRequiresForkAccept("none")).toBe(false);
  });
});

describe("slice 6 activity", () => {
  it("notifies on add, Review opened, merged, Zip proposed", () => {
    expect(vaultActivityBody("member_added", { vaultTitle: "Studio", actorLabel: "Alex" })).toMatch(
      /added you to Studio/
    );
    expect(vaultActivityRecipients("member_added", { actorId: "a", inviteeId: "b" })).toEqual(["b"]);
    expect(
      vaultActivityRecipients("review_opened", {
        actorId: "b",
        ownerId: "a",
        criticIds: ["e"],
        maintainerIds: ["m"],
      })
    ).toEqual(["a", "m", "e"]);
    expect(
      vaultActivityRecipients("review_merged", { actorId: "a", pinupAuthorId: "b", ownerId: "a" })
    ).toEqual(["b"]);
    expect(vaultActivityRecipients("zip_proposed", { actorId: "b", ownerId: "a" })).toEqual(["a"]);
    expect(vaultActivityHref("p1", "r1", "review_opened")).toBe("/projects/p1?tab=office_hours&pinup=r1");
    expect(vaultActivityHref("p1", null, "zip_proposed")).toBe("/projects/p1?tab=sheets");
    expect(vaultActivityBody("review_opened", { pinupTitle: "Canopy", actorLabel: "B" })).toMatch(
      /opened Office Hours/
    );
    expect(vaultActivityBody("zip_proposed", { vaultTitle: "Parent", actorLabel: "B" })).toMatch(/Zip/);
  });
});
