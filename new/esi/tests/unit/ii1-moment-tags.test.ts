import { describe, expect, it } from "vitest";
import {
  collabInviteInboxTitle,
  formatCollabInviteInboxCopy,
  normalizeCollabInviteMode,
  shouldNavigateAfterCollabAccept,
} from "@/lib/ii1/collab-invite-copy";
import { isLaneSeatTaken, processFillTypeIndex } from "@/lib/ii1/process-fill-type";
import { II1_TAG_MAX, sanitizeTaggedUserIds } from "@/lib/db/ii1-moment-tags";

describe("sanitizeTaggedUserIds (add/remove helpers)", () => {
  const owner = "owner-1";

  it("adds people while skipping the owner", () => {
    expect(sanitizeTaggedUserIds([owner, "friend-1"], owner)).toEqual(["friend-1"]);
  });

  it("removes by omission (replace list without that id)", () => {
    const before = ["a", "b", "c"];
    const afterRemove = before.filter((id) => id !== "b");
    expect(sanitizeTaggedUserIds(afterRemove, owner)).toEqual(["a", "c"]);
  });

  it("drops blanks and duplicates", () => {
    expect(sanitizeTaggedUserIds(["", " a ", "a", "a", "b"], owner)).toEqual(["a", "b"]);
  });

  it("caps at II1_TAG_MAX", () => {
    const ids = Array.from({ length: II1_TAG_MAX + 5 }, (_, i) => `u${i}`);
    expect(sanitizeTaggedUserIds(ids, owner)).toHaveLength(II1_TAG_MAX);
  });

  it("returns empty when only the owner is listed", () => {
    expect(sanitizeTaggedUserIds([owner, owner, ""], owner)).toEqual([]);
  });
});

describe("collab invite accept / decline copy helpers", () => {
  it("normalizes invite modes", () => {
    expect(normalizeCollabInviteMode("lane")).toBe("lane");
    expect(normalizeCollabInviteMode("collaborator")).toBe("collaborator");
    expect(normalizeCollabInviteMode("remake")).toBe("remake");
    expect(normalizeCollabInviteMode(undefined)).toBe("remake");
  });

  it("formats remake, collaborator, and lane inbox lines", () => {
    expect(
      formatCollabInviteInboxCopy({
        inviterHandle: "turkson",
        inviteMode: "remake",
      }),
    ).toBe("@turkson invited you to remake");
    expect(
      formatCollabInviteInboxCopy({
        inviterHandle: "nana",
        inviteMode: "collaborator",
      }),
    ).toBe("@nana invited you to collaborate");
    expect(
      formatCollabInviteInboxCopy({
        inviterHandle: "lily",
        inviteMode: "lane",
        assignedTypeIndex: 2,
      }),
    ).toBe("@lily invited you to lane T3");
  });

  it("titles the inbox from invite mix", () => {
    expect(collabInviteInboxTitle([{ inviteMode: "remake" }])).toBe("Remake invites");
    expect(collabInviteInboxTitle([{ inviteMode: "collaborator" }])).toBe(
      "Collaborator invites",
    );
    expect(
      collabInviteInboxTitle([{ inviteMode: "remake" }, { inviteMode: "lane" }]),
    ).toBe("Invites");
  });

  it("only navigates after remake accept", () => {
    expect(shouldNavigateAfterCollabAccept("remake")).toBe(true);
    expect(shouldNavigateAfterCollabAccept("collaborator")).toBe(false);
    expect(shouldNavigateAfterCollabAccept("lane")).toBe(false);
  });
});

describe("processFillTypeIndex (lane cell fill)", () => {
  it("keeps the tapped cell for the owner even when assignedLane is T1", () => {
    expect(
      processFillTypeIndex({
        fillTargetType: 2,
        assignedLane: 0,
        isOwner: true,
        laneTriptych: true,
      }),
    ).toBe(2);
  });

  it("locks non-owners to their assigned lane on lane collab", () => {
    expect(
      processFillTypeIndex({
        fillTargetType: 2,
        assignedLane: 1,
        isOwner: false,
        laneTriptych: true,
      }),
    ).toBe(1);
  });

  it("uses the tapped cell when not lane triptych", () => {
    expect(
      processFillTypeIndex({
        fillTargetType: 2,
        assignedLane: 1,
        isOwner: false,
        laneTriptych: false,
      }),
    ).toBe(2);
  });
});

describe("isLaneSeatTaken", () => {
  it("treats active seats as taken and left seats as open", () => {
    expect(
      isLaneSeatTaken(
        [
          { typeIndex: 1, userId: "a", status: "active" },
          { typeIndex: 2, userId: "b", status: "left" },
        ],
        1,
      ),
    ).toBe(true);
    expect(
      isLaneSeatTaken(
        [
          { typeIndex: 1, userId: "a", status: "active" },
          { typeIndex: 2, userId: "b", status: "left" },
        ],
        2,
      ),
    ).toBe(false);
  });

  it("treats missing status with a userId as taken", () => {
    expect(isLaneSeatTaken([{ typeIndex: 2, userId: "c" }], 2)).toBe(true);
  });
});
