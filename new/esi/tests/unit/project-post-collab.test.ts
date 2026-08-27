import { describe, expect, it } from "vitest";
import {
  formatIi1CollabHeaderNames,
  resolveIi1AuthorStack,
  resolveIi1Collaborators,
} from "@/lib/ii1/post-authorship";
import {
  projectPostShouldBeCollab,
  resolveProjectCoAuthorUserIds,
} from "@/lib/ii1/project-post-collab";

describe("project post collab authorship", () => {
  it("maps vault members to co-authors excluding the poster", () => {
    expect(
      resolveProjectCoAuthorUserIds({
        posterUserId: "owner",
        projectOwnerId: "owner",
        collaboratorUserIds: ["bea", "cy", "owner"],
      }),
    ).toEqual(["bea", "cy"]);
  });

  it("includes project owner when a collaborator posts", () => {
    expect(
      resolveProjectCoAuthorUserIds({
        posterUserId: "bea",
        projectOwnerId: "owner",
        collaboratorUserIds: ["bea", "cy"],
      }).sort(),
    ).toEqual(["cy", "owner"]);
  });

  it("stays solo when the vault has no other members", () => {
    expect(
      resolveProjectCoAuthorUserIds({
        posterUserId: "owner",
        projectOwnerId: "owner",
        collaboratorUserIds: [],
      }),
    ).toEqual([]);
    expect(
      projectPostShouldBeCollab({
        posterUserId: "owner",
        projectOwnerId: "owner",
        collaboratorUserIds: [],
      }),
    ).toBe(false);
    expect(
      projectPostShouldBeCollab({
        posterUserId: "owner",
        projectOwnerId: "owner",
        collaboratorUserIds: ["bea"],
      }),
    ).toBe(true);
  });

  it("feeds Instagram-style header bubbles and names from project co-authors", () => {
    const coAuthorIds = resolveProjectCoAuthorUserIds({
      posterUserId: "a",
      projectOwnerId: "a",
      collaboratorUserIds: ["b", "c"],
    });
    const collaborators = coAuthorIds.map((userId) =>
      userId === "b"
        ? { userId: "b", handle: "bea", displayName: "Bea" }
        : { userId: "c", handle: "cy", displayName: "Cy" },
    );
    const post = {
      author: { userId: "a", handle: "ada", displayName: "Ada" },
      collaborators,
    };
    expect(resolveIi1Collaborators(post).map((p) => p.handle)).toEqual(["bea", "cy"]);
    expect(resolveIi1AuthorStack(post, { maxBubbles: 3 }).map((p) => p.handle)).toEqual([
      "ada",
      "bea",
      "cy",
    ]);
    expect(formatIi1CollabHeaderNames(post.author, collaborators)).toBe("Ada, Bea, and Cy");
  });
});
