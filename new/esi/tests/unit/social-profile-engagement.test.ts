import { describe, expect, it } from "vitest";
import {
  assertCanRepost,
  MAX_SELF_REPOSTS,
  parseRepostFeedItemId,
  repostFeedItemId,
} from "@/lib/social/repost-rules";
import {
  filterPublicMoments,
  filterPublicProfileFields,
  publicPayloadLeaksPrivate,
} from "@/lib/social/public-profile-filter";
import {
  buildOutgoingShareText,
  buildPostPermalink,
  buildShareTargets,
  resolveInstagramStoryPlan,
} from "@/lib/social/share-links";
import { parseProcessDrafts } from "@/lib/db/process-stamps";
import { processStampsToIi1 } from "@/lib/morpho/moment-to-ii1";

describe("repost rules", () => {
  it("rejects missing and private posts", () => {
    expect(assertCanRepost({ viewerUserId: "a", moment: null }).ok).toBe(false);
    expect(
      assertCanRepost({
        viewerUserId: "a",
        moment: { id: "m1", userId: "b", visibility: "private" },
      }).ok,
    ).toBe(false);
  });

  it("allows self-reposts up to the MVP cap and blocks past the limit", () => {
    expect(
      assertCanRepost({
        viewerUserId: "a",
        moment: { id: "m1", userId: "a", visibility: "public" },
        selfRepostCount: 0,
      }),
    ).toEqual({ ok: true });
    expect(
      assertCanRepost({
        viewerUserId: "a",
        moment: { id: "m1", userId: "a", visibility: "public" },
        selfRepostCount: MAX_SELF_REPOSTS - 1,
      }),
    ).toEqual({ ok: true });
    expect(
      assertCanRepost({
        viewerUserId: "a",
        moment: { id: "m1", userId: "a", visibility: "public" },
        selfRepostCount: MAX_SELF_REPOSTS,
      }),
    ).toEqual({ ok: false, code: "self_repost_limit" });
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
      timeMachineMark: false,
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

  it("keeps process stamps on public moments", () => {
    const moments = filterPublicMoments([
      {
        id: "1",
        kind: "media",
        visibility: "public",
        caption: "ok",
        createdAt: "2026-01-01",
        processStamps: [
          {
            id: "s1",
            label: "SKETCH",
            sortOrder: 0,
            options: [{ id: "o1", label: "SKETCH", mediaUrl: "https://x/a.png", sortOrder: 0 }],
          },
        ],
      },
    ]);
    expect(moments[0]?.processStamps?.[0]?.label).toBe("SKETCH");
  });

  it("keeps collage frame, aspect, and owner crop on public moments", () => {
    const moments = filterPublicMoments([
      {
        id: "1",
        kind: "media",
        visibility: "public",
        caption: "ok",
        createdAt: "2026-01-01",
        aspect: "portrait",
        feedLayout: "triptych",
        collage: "hero-right",
        processStamps: [
          {
            id: "s1",
            label: "SKETCH",
            sortOrder: 0,
            options: [
              {
                id: "o1",
                label: "SKETCH",
                mediaUrl: "https://x/a.png",
                sortOrder: 0,
                focal: "30.0 70.0 1.40",
              },
            ],
          },
        ],
      },
    ]);
    expect(moments[0]?.aspect).toBe("portrait");
    expect(moments[0]?.feedLayout).toBe("triptych");
    expect(moments[0]?.collage).toBe("hero-right");
    expect(moments[0]?.processStamps?.[0]?.options[0]?.focal).toBe("30.0 70.0 1.40");
  });
});

describe("share links", () => {
  it("builds permalink and share destinations", () => {
    const url = buildPostPermalink("https://tryesi.com", "@ada", "post-1");
    expect(url).toBe("https://tryesi.com/m/post-1");
    const targets = buildShareTargets(url, "Hello");
    expect(targets.map((t) => t.channel)).toEqual([
      "copy",
      "native",
      "twitter",
      "whatsapp",
      "sms",
      "facebook",
      "linkedin",
      "instagram",
      "instagram_reels",
      "tiktok",
      "instagram_story",
    ]);
    expect(targets.find((t) => t.channel === "instagram_reels")?.label).toBe("Reels");
    expect(targets.find((t) => t.channel === "instagram_reels")?.surface).toBe("paste_media");
    expect(targets.find((t) => t.channel === "whatsapp")?.href).toContain("wa.me");
    const x = targets.find((t) => t.channel === "twitter");
    expect(x?.href).toContain("twitter.com/intent/tweet");
    expect(x?.href).toContain("url=");
    expect(x?.href).not.toMatch(/text=Hello%0Ahttps/);
    expect(x?.surface).toBe("unfurl");
    expect(targets.find((t) => t.channel === "instagram")?.surface).toBe("paste_media");
    expect(targets.find((t) => t.channel === "tiktok")?.surface).toBe("paste_media");
    const ig = targets.find((t) => t.channel === "instagram_story");
    expect(ig?.strategies).toEqual(["web_share_file", "clipboard_open", "mobile_intent"]);
    expect(ig?.hint).toMatch(/link sticker/i);
  });

  it("builds paste text for Instagram and TikTok", () => {
    const text = buildOutgoingShareText({
      permalink: "https://tryesi.com/m/post-1",
      handle: "@ada",
      caption: "First sketch",
    });
    expect(text).toBe("First sketch\n\n@ada on II.I\n\nhttps://tryesi.com/m/post-1");
  });

  it("resolves Instagram Story strategies honestly", () => {
    expect(
      resolveInstagramStoryPlan({
        userAgent: "Mozilla/5.0 (Windows NT 10.0)",
        canShareFiles: false,
        hasMediaFile: false,
      }).strategy,
    ).toBe("clipboard_open");
    expect(
      resolveInstagramStoryPlan({
        userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)",
        canShareFiles: false,
        hasMediaFile: false,
      }),
    ).toEqual({ strategy: "mobile_intent", openHref: "instagram://story-camera" });
    expect(
      resolveInstagramStoryPlan({
        userAgent: "Mozilla/5.0 (Linux; Android 14)",
        canShareFiles: true,
        hasMediaFile: true,
      }).strategy,
    ).toBe("web_share_file");
  });
});

describe("process stamps", () => {
  it("parses create-post process drafts", () => {
    const drafts = parseProcessDrafts([
      { label: " SKETCH " },
      { label: "", options: [] },
      {
        label: "BUILD",
        options: [{ label: "BTS", mediaUrl: "https://cdn/x.png", mediaKind: "image" }],
      },
    ]);
    expect(drafts).toHaveLength(2);
    expect(drafts[0]).toEqual({
      label: "SKETCH",
      faceMediaUrl: undefined,
      faceMediaKind: undefined,
      options: [],
    });
    expect(drafts[1]?.options[0]?.mediaUrl).toBe("https://cdn/x.png");
  });

  it("maps structured stamps into Ii1 process strip", () => {
    const process = processStampsToIi1(
      "m1",
      [
        {
          id: "s0",
          label: "SKETCH",
          sortOrder: 0,
          faceMediaUrl: "https://cdn/sketch.png",
          options: [
            { id: "o0", label: "SKETCH", mediaUrl: "https://cdn/sketch.png", sortOrder: 0 },
            { id: "o1", label: "BTS", mediaUrl: "https://cdn/bts.png", sortOrder: 1 },
          ],
        },
        {
          id: "s1",
          label: "COMPLETE",
          sortOrder: 1,
          faceMediaUrl: "https://cdn/done.png",
          options: [{ id: "o2", label: "COMPLETE", mediaUrl: "https://cdn/done.png", sortOrder: 0 }],
        },
      ],
      { url: "https://cdn/main.png", mediaKind: "image", label: "COMPLETE" },
    );
    expect(process).toHaveLength(2);
    expect(process[0]?.label).toBe("SKETCH");
    expect(process[0]?.options).toHaveLength(2);
    expect(process[1]?.face.url).toBe("https://cdn/done.png");
  });

  it("writes no process stamps for a single-photo media post with no DB stamps", () => {
    const process = processStampsToIi1("m1", [], {
      url: "https://cdn/main.png",
      mediaKind: "image",
      label: "COMPLETE",
      kind: "media",
    });
    expect(process).toHaveLength(0);
  });

  it("keeps a lone BTS stamp for behind-the-scenes moments with no DB stamps", () => {
    const process = processStampsToIi1("m1", [], {
      url: "https://cdn/bts.png",
      mediaKind: "image",
      label: "Studio pass",
      kind: "behind",
    });
    expect(process).toHaveLength(1);
    expect(process[0]?.label).toBe("BTS");
    expect(process[0]?.face.url).toBe("https://cdn/bts.png");
  });
});
