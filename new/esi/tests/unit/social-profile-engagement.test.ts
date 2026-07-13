import { describe, expect, it } from "vitest";
import {
  assertCanRepost,
  parseRepostFeedItemId,
  repostFeedItemId,
} from "@/lib/social/repost-rules";
import {
  filterPublicMoments,
  filterPublicProfileFields,
  publicPayloadLeaksPrivate,
} from "@/lib/social/public-profile-filter";
import { buildPostPermalink, buildShareTargets } from "@/lib/social/share-links";

describe("repost rules", () => {
  it("rejects missing, private, and self reposts", () => {
    expect(assertCanRepost({ viewerUserId: "a", moment: null }).ok).toBe(false);
    expect(
      assertCanRepost({
        viewerUserId: "a",
        moment: { id: "m1", userId: "b", visibility: "private" },
      }).ok,
    ).toBe(false);
    expect(
      assertCanRepost({
        viewerUserId: "a",
        moment: { id: "m1", userId: "a", visibility: "public" },
      }),
    ).toEqual({ ok: false, code: "self_repost" });
  });

  it("allows public third-party reposts and parses feed ids", () => {
    expect(
      assertCanRepost({
        viewerUserId: "a",
        moment: { id: "m1", userId: "b", visibility: "public" },
      }),
    ).toEqual({ ok: true });
    const id = repostFeedItemId("user-a", "moment-1");
    expect(id).toBe("repost:user-a:moment-1");
    expect(parseRepostFeedItemId(id)).toEqual({
      reposterUserId: "user-a",
      targetId: "moment-1",
    });
  });
});

describe("public profile filter", () => {
  it("keeps public fields and drops private moments", () => {
    const profile = filterPublicProfileFields({
      handle: "ada",
      displayName: "Ada",
      bio: "Builder",
      tagline: "II.I",
      studioNote: "secret",
      defaultVaultVisibility: "private",
    });
    expect(profile).toEqual({
      handle: "ada",
      displayName: "Ada",
      bio: "Builder",
      tagline: "II.I",
      avatarUrl: undefined,
      avatarObjectPosition: undefined,
      pulseNote: undefined,
    });

    const moments = filterPublicMoments([
      { id: "1", kind: "media", visibility: "public", caption: "ok", createdAt: "2026-01-01" },
      { id: "2", kind: "media", visibility: "private", caption: "nope", createdAt: "2026-01-02" },
    ]);
    expect(moments).toHaveLength(1);
    expect(moments[0]?.id).toBe("1");
  });

  it("detects private key leaks in public payloads", () => {
    expect(publicPayloadLeaksPrivate({ profile: { handle: "x" }, private: { studioNote: "x" } })).toContain(
      "private",
    );
    expect(
      publicPayloadLeaksPrivate({
        profile: { handle: "x", displayName: "X", bio: "", tagline: "" },
        moments: [],
      }),
    ).toEqual([]);
  });
});

describe("share links", () => {
  it("builds permalink and share destinations", () => {
    const url = buildPostPermalink("https://tryesi.com", "@ada", "post-1");
    expect(url).toBe("https://tryesi.com/u/ada#ii1-post-post-1");
    const targets = buildShareTargets(url, "Hello");
    expect(targets.map((t) => t.channel)).toEqual([
      "copy",
      "native",
      "whatsapp",
      "linkedin",
      "twitter",
      "instagram_story",
    ]);
    expect(targets.find((t) => t.channel === "whatsapp")?.href).toContain("wa.me");
  });
});
