import { describe, expect, it } from "vitest";
import {
  canAuthorAddOn,
  formatAuthorAddonCount,
  isAuthorLineAddon,
  latestAuthorTextTip,
  partitionLineChainMoments,
  resolveAuthorAddonParentId,
} from "@/lib/ii1/line-addon";
import { II1_LINE_ADDON_CONTEXT, II1_LINE_ADDON_VERB } from "@/lib/ii1/shipped-lines";

describe("line author Add on helpers", () => {
  const root = {
    id: "root-1",
    userId: "author-a",
    replyToLineId: null as string | null,
    createdAt: "2026-09-05T10:00:00.000Z",
    body: "first drop",
    active: true,
  };

  it("allows Add on only for the author on an active tip", () => {
    expect(canAuthorAddOn(root, "author-a")).toBe(true);
    expect(canAuthorAddOn(root, "stranger")).toBe(false);
    expect(canAuthorAddOn(root, null)).toBe(false);
    expect(canAuthorAddOn({ ...root, active: false }, "author-a")).toBe(false);
  });

  it("marks same-author chain replies as Add ons, not stranger Seals", () => {
    const addon = {
      id: "a1",
      userId: "author-a",
      replyToLineId: "root-1",
      createdAt: "2026-09-05T11:00:00.000Z",
    };
    const seal = {
      id: "s1",
      userId: "friend-b",
      replyToLineId: "root-1",
      createdAt: "2026-09-05T11:30:00.000Z",
    };
    expect(isAuthorLineAddon(addon, root.userId)).toBe(true);
    expect(isAuthorLineAddon(seal, root.userId)).toBe(false);
    expect(isAuthorLineAddon({ ...root, replyToLineId: null }, root.userId)).toBe(false);
  });

  it("partitions chain moments and resolves the latest author tip parent", () => {
    const replies = [
      {
        id: "a1",
        userId: "author-a",
        replyToLineId: "root-1",
        createdAt: "2026-09-05T11:00:00.000Z",
        body: "second thought",
      },
      {
        id: "s1",
        userId: "friend-b",
        replyToLineId: "root-1",
        createdAt: "2026-09-05T11:15:00.000Z",
        body: "nice",
      },
      {
        id: "a2",
        userId: "author-a",
        replyToLineId: "a1",
        createdAt: "2026-09-05T12:00:00.000Z",
        body: "third tip",
      },
    ];
    const { authorAddons, communitySeals } = partitionLineChainMoments(root, replies);
    expect(authorAddons.map((r) => r.id)).toEqual(["a1", "a2"]);
    expect(communitySeals.map((r) => r.id)).toEqual(["s1"]);
    expect(latestAuthorTextTip(root, replies).id).toBe("a2");
    expect(resolveAuthorAddonParentId(root, replies)).toBe("a2");
    expect(resolveAuthorAddonParentId(root, [])).toBe("root-1");
    expect(formatAuthorAddonCount(2)).toBe("2 add-ons");
  });

  it("exposes Add on vocabulary (not silent edit)", () => {
    expect(II1_LINE_ADDON_VERB).toBe("Add on");
    expect(II1_LINE_ADDON_CONTEXT.toLowerCase()).toMatch(/prior text/);
  });
});
