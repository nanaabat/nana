import { describe, expect, it } from "vitest";
import {
  actorHandleFromIdentity,
  canWriteBranch,
  isForeignVaultLinkFailure,
  isReadOnlyRole,
  linkedVaultWriteLaneFields,
  personalBranchName,
  personalTimelineId,
  resolveWriteLane,
  shouldWriteMain,
} from "@/lib/ooo/doud-collab-branch";

describe("Doud collab write lane", () => {
  it("owners write main and contributors write a stable @handle branch", () => {
    expect(shouldWriteMain("owner")).toBe(true);
    expect(shouldWriteMain("maintainer")).toBe(true);
    expect(shouldWriteMain("contributor")).toBe(false);
    expect(canWriteBranch("contributor")).toBe(true);
    expect(isReadOnlyRole("viewer")).toBe(true);
    expect(isReadOnlyRole("reviewer")).toBe(true);
    expect(personalBranchName("Alex")).toBe("@alex");
  });

  it("reuses the same timeline for the same account on a second machine", () => {
    const userId = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
    const first = resolveWriteLane({
      role: "contributor",
      userId,
      actorHandle: "alex",
    });
    const second = resolveWriteLane({
      role: "contributor",
      userId,
      actorHandle: "alex",
      existingTimelineId: first.timelineId,
    });
    expect(first.branchName).toBe("@alex");
    expect(first.timelineId).toBe(personalTimelineId(userId, "alex"));
    expect(second.timelineId).toBe(first.timelineId);
    expect(first.branchKind).toBe("branch");
  });

  it("keeps owners on main even if a collab sidecar is present", () => {
    const lane = resolveWriteLane({
      role: "owner",
      userId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      actorHandle: "nana",
      existingTimelineId: "tl_collab_aaaaaaaa",
    });
    expect(lane.timelineId).toBe("tl_main");
    expect(lane.branchName).toBe("main");
  });

  it("builds a handle from email when the session did not send one", () => {
    expect(
      actorHandleFromIdentity({ email: "Alex.Kim@studio.com", userId: null }),
    ).toBe("alex.kim");
  });

  it("treats an explicit none role as read-only, not a new contributor branch", () => {
    const lane = resolveWriteLane({
      role: "none",
      userId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      actorHandle: "alex",
    });
    expect(lane.readOnly).toBe(true);
    expect(lane.timelineId).toBe("tl_main");
  });

  it("treats another-account link failure as revoked access", () => {
    expect(isForeignVaultLinkFailure("Vault linked to another account")).toBe(true);
    expect(isForeignVaultLinkFailure("network timeout")).toBe(false);
  });

  it("stamps a person-to-person shared vault with the contributor write lane", () => {
    const lane = linkedVaultWriteLaneFields({
      membershipRole: "contributor",
      userId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      actorHandle: "alex",
    });
    expect(lane.working_branch).toBe("@alex");
    expect(lane.timeline_id).toBe(personalTimelineId("aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee", "alex"));
    const owner = linkedVaultWriteLaneFields({
      membershipRole: "owner",
      userId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      actorHandle: "nana",
    });
    expect(owner.working_branch).toBe("main");
    expect(owner.timeline_id).toBe("tl_main");
  });
});
