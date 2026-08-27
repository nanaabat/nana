import { describe, expect, it } from "vitest";
import {
  formatIi1CollabHeaderNames,
  isIi1ForkAttribution,
  isIi1RepostAttribution,
  isIi1RepostCard,
  resolveIi1AuthorStack,
  resolveIi1Collaborators,
  resolveIi1ForkParentPerson,
  resolveIi1HeaderAuthor,
} from "@/lib/ii1/post-authorship";

describe("ii1 post authorship", () => {
  it("merges lane + collaborator people and excludes primary author", () => {
    const collabs = resolveIi1Collaborators({
      author: { userId: "a", handle: "ada", displayName: "Ada" },
      collaborators: [
        { userId: "b", handle: "bea", displayName: "Bea" },
        { userId: "a", handle: "ada", displayName: "Ada" },
      ],
      laneAssignments: [
        { typeIndex: 1, userId: "c", handle: "cy", displayName: "Cy" },
        { typeIndex: 0, userId: "a", handle: "ada", displayName: "Ada" },
      ],
    });
    expect(collabs.map((c) => c.handle)).toEqual(["bea", "cy"]);
  });

  it("builds overlapping avatar stack author-first", () => {
    const stack = resolveIi1AuthorStack(
      {
        author: { userId: "a", handle: "ada", displayName: "Ada" },
        collaborators: [
          { userId: "b", handle: "bea", displayName: "Bea" },
          { userId: "c", handle: "cy", displayName: "Cy" },
          { userId: "d", handle: "dee", displayName: "Dee" },
        ],
      },
      { maxBubbles: 3 },
    );
    expect(stack.map((p) => p.handle)).toEqual(["ada", "bea", "cy"]);
  });

  it("formats name and name headers", () => {
    expect(
      formatIi1CollabHeaderNames(
        { displayName: "Ada" },
        [{ displayName: "Bea" }],
      ),
    ).toBe("Ada and Bea");
    expect(
      formatIi1CollabHeaderNames(
        { displayName: "Ada" },
        [{ displayName: "Bea" }, { displayName: "Cy" }],
      ),
    ).toBe("Ada, Bea, and Cy");
  });

  it("distinguishes fork / repost / repost card signals", () => {
    expect(isIi1ForkAttribution({ forkParentHandle: "ori" })).toBe(true);
    expect(isIi1ForkAttribution({ forkParentMomentId: "m-parent" })).toBe(true);
    expect(isIi1RepostAttribution({ repostOf: { targetId: "m1" } })).toBe(true);
    expect(
      isIi1RepostCard({
        author: { handle: "ada" },
        repostedBy: { handle: "bea" },
      }),
    ).toBe(true);
    expect(isIi1ForkAttribution({})).toBe(false);
  });

  it("maps fork parent person for the header circle", () => {
    const parent = resolveIi1ForkParentPerson({
      forkParentHandle: "turkson",
      forkParentDisplayName: "Turkson",
      forkParentAvatarUrl: "https://cdn.example/t.png",
    });
    expect(parent).toEqual({
      handle: "turkson",
      displayName: "Turkson",
      avatarUrl: "https://cdn.example/t.png",
    });
    expect(resolveIi1ForkParentPerson({ forkParentMomentId: "x" })).toBeNull();
  });

  it("keeps original author in header on repost cards", () => {
    const header = resolveIi1HeaderAuthor({
      author: { handle: "ada", displayName: "Ada" },
      repostedBy: { handle: "bea", displayName: "Bea" },
    });
    expect(header?.handle).toBe("ada");
  });
});
