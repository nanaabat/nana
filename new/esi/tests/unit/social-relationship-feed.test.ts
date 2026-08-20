import { describe, expect, it } from "vitest";
import {
  applyRelationLensToPost,
  orderFeedByViewerRelation,
  profileProcessTabVisible,
  relationFeedTier,
  relationSortBias,
  resolveViewerAuthorRelation,
  shapeExploreFeedForViewer,
} from "@/lib/social/relationship-feed";
import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";
import type { Ii1Post } from "@/lib/morpho/post-formats";
import {
  FOLLOWER_EDGE_TYPES,
  FOLLOWER_STANCE_TYPES,
  isSocialEdgeType,
  PRIVATE_MEMBER_LIST_TYPES,
} from "@/lib/social/relationship-types";

function item(handle: string, createdAt: string): ExploreFeedItem {
  return {
    id: `${handle}-${createdAt}`,
    kind: "media",
    visibility: "public",
    caption: `Post by ${handle}`,
    createdAt,
    mediaUrl: "data:image/png;base64,xx",
    author: { handle, displayName: handle },
  };
}

function samplePost(): Ii1Post {
  return {
    id: "1",
    aspect: "portrait",
    mediaKind: "image",
    main: { id: "m", url: "/x.png", mediaKind: "image" },
    process: [
      {
        id: "t0",
        face: { id: "a", url: "/a.png", mediaKind: "image" },
        options: [{ id: "a", url: "/a.png", mediaKind: "image" }],
      },
      {
        id: "t1",
        face: { id: "b", url: "/b.png", mediaKind: "image" },
        options: [{ id: "b", url: "/b.png", mediaKind: "image" }],
      },
    ],
    caption: "Studio drop",
    createdAt: "2026-07-12T10:00:00.000Z",
  };
}

describe("social relationship feed", () => {
  it("resolves stance over following", () => {
    expect(resolveViewerAuthorRelation({ following: true, stance: "hater" })).toBe("hater");
    expect(resolveViewerAuthorRelation({ following: true, stance: null })).toBe("following");
    expect(resolveViewerAuthorRelation({ following: false, stance: null })).toBe("none");
  });

  it("maps relation to feed tier matrix", () => {
    expect(relationFeedTier("lover")).toBe("full_process");
    expect(relationFeedTier("friend")).toBe("full_process");
    expect(relationFeedTier("hater")).toBe("full_process");
    expect(relationFeedTier("none")).toBe("full_process");
    expect(relationFeedTier("following")).toBe("full_process");
  });

  it("sorts lovers above neutrals and haters below", () => {
    expect(relationSortBias("lover")).toBeGreaterThan(relationSortBias("none"));
    expect(relationSortBias("hater")).toBeLessThan(relationSortBias("none"));

    const items = [
      item("neutral", "2026-07-12T12:00:00.000Z"),
      item("hated", "2026-07-12T13:00:00.000Z"),
      item("loved", "2026-07-12T11:00:00.000Z"),
    ];
    const map = new Map([
      ["hated", "hater" as const],
      ["loved", "lover" as const],
    ]);
    const ordered = orderFeedByViewerRelation(items, map);
    expect(ordered.map((i) => i.author.handle)).toEqual(["loved", "neutral", "hated"]);
  });

  it("shapes feed with counterview vs devoted lenses", () => {
    const shaped = shapeExploreFeedForViewer(
      [item("a", "2026-07-12T10:00:00.000Z"), item("b", "2026-07-12T11:00:00.000Z")],
      new Map([
        ["a", "hater"],
        ["b", "lover"],
      ]),
    );
    expect(shaped[0]?.author.handle).toBe("b");
    expect(shaped[0]?.feedLens).toBe("devoted");
    expect(shaped[1]?.feedLens).toBe("counterview");
  });

  it("keeps full S×T process for every relation; hater only changes the lens", () => {
    const post = samplePost();

    const hater = applyRelationLensToPost(post, "hater");
    expect(hater.process).toHaveLength(2);
    expect(hater.feedLens).toBe("counterview");

    const friend = applyRelationLensToPost(post, "friend");
    expect(friend.process).toHaveLength(2);
    expect(friend.feedLens).toBe("circle");

    const lover = applyRelationLensToPost(post, "lover");
    expect(lover.process).toHaveLength(2);
    expect(lover.feedLens).toBe("devoted");

    const none = applyRelationLensToPost(post, "none");
    expect(none.process).toHaveLength(2);

    const owner = applyRelationLensToPost(post, "none", { isOwner: true });
    expect(owner.process).toHaveLength(2);
  });

  it("shows process tab only for owner, lover, or friend viewers", () => {
    expect(profileProcessTabVisible("lover", false)).toBe(true);
    expect(profileProcessTabVisible("friend", false)).toBe(true);
    expect(profileProcessTabVisible("hater", false)).toBe(false);
    expect(profileProcessTabVisible("none", false)).toBe(false);
    expect(profileProcessTabVisible("none", true)).toBe(true);
  });

  it("keeps friends/haters/lovers member lists private; followers include following + stance", () => {
    expect(PRIVATE_MEMBER_LIST_TYPES).toEqual(["friend", "hater", "lover"]);
    expect([...FOLLOWER_STANCE_TYPES]).toEqual(["friend", "hater", "lover"]);
    expect([...FOLLOWER_EDGE_TYPES]).toEqual(["following", "friend", "hater", "lover"]);
    expect(isSocialEdgeType("following")).toBe(true);
    expect(isSocialEdgeType("block")).toBe(false);
  });
});
