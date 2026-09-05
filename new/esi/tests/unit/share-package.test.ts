import { describe, expect, it } from "vitest";
import { encodeChainShare, parseChainShare } from "@/lib/social/chain-share";
import {
  adaptChainCard,
  adaptFilesOnly,
  adaptOgLink,
  adaptQuote,
  adaptTextLink,
  buildChronicleSharePackage,
  buildLineSharePackage,
  buildPostSharePackage,
  buildVaultSharePackage,
  deepenMomentHref,
  shareKindToChainKind,
} from "@/lib/social/share-package";
import {
  buildShareUrl,
  parseShareLandingParams,
} from "@/lib/social/share-modes";

describe("SharePackage builders", () => {
  it("builds process package with still + stamp deep link", () => {
    const pkg = buildPostSharePackage({
      postId: "post-abc",
      handle: "ada",
      caption: "First sketch",
      mode: "process",
      stillIndex: 2,
      stampId: "stamp-9",
      mediaUrl: "https://cdn.example/still.jpg",
      origin: "https://tryesi.com",
    });
    expect(pkg.kind).toBe("process");
    expect(pkg.permalink).toContain("/m/post-abc");
    expect(pkg.permalink).toContain("view=process");
    expect(pkg.permalink).toContain("i=2");
    expect(pkg.permalink).toContain("stamp=stamp-9");
    expect(pkg.inAppHref).toBe("/m/post-abc?view=process&i=2&stamp=stamp-9");
    expect(pkg.ogImageUrl).toContain("view=process");
    expect(pkg.ogImageUrl).toContain("i=2");
    expect(pkg.process?.stampId).toBe("stamp-9");
  });

  it("builds vault package with public /u/{handle}/{slug}", () => {
    const pkg = buildVaultSharePackage({
      vaultId: "vault-uuid",
      handle: "nana",
      slug: "canopy",
      visibility: "public",
      title: "Canopy",
      origin: "https://tryesi.com",
    });
    expect(pkg.kind).toBe("vault");
    expect(pkg.permalink).toBe("https://tryesi.com/u/nana/canopy");
    expect(pkg.inAppHref).toBe("/u/nana/canopy");
    expect(pkg.ogImageUrl).toBe("https://tryesi.com/u/nana/canopy/opengraph-image");
    expect(pkg.permalink).not.toContain("/projects/");
  });

  it("builds chronicle package with state selector", () => {
    const pkg = buildChronicleSharePackage({
      vaultId: "vault-uuid",
      stateId: "state-1",
      handle: "nana",
      slug: "canopy",
      visibility: "public",
      title: "Facade tip",
      origin: "https://tryesi.com",
    });
    expect(pkg.kind).toBe("chronicle");
    expect(pkg.permalink).toContain("/u/nana/canopy");
    expect(pkg.permalink).toContain("tab=chronicle");
    expect(pkg.permalink).toContain("state=state-1");
    expect(pkg.ogImageUrl).toBe("https://tryesi.com/u/nana/canopy/opengraph-image?state=state-1");
  });

  it("builds line package with parent provenance", () => {
    const pkg = buildLineSharePackage({
      lineId: "11111111-1111-4111-8111-111111111111",
      body: "Facade note\n/m/post-abc",
      handle: "maya",
      parentId: "22222222-2222-4222-8222-222222222222",
      workPostId: "post-abc",
      origin: "https://tryesi.com",
    });
    expect(pkg.kind).toBe("line");
    expect(pkg.process?.parentId).toBe("22222222-2222-4222-8222-222222222222");
    expect(pkg.permalink).toContain("tryesi.com");
  });
});

describe("SharePackage adapters", () => {
  it("ogLink / textLink / filesOnly / chainCard / quote", () => {
    const pkg = buildPostSharePackage({
      postId: "post-abc",
      handle: "ada",
      caption: "First sketch",
      mode: "process",
      stillIndex: 1,
      stampId: "s1",
      mediaUrl: "/media/a.jpg",
      origin: "https://tryesi.com",
    });

    const og = adaptOgLink(pkg);
    expect(og.adapter).toBe("ogLink");
    expect(og.url).toContain("view=process");
    expect(og.text).toContain("II.I");

    const text = adaptTextLink(pkg);
    expect(text.adapter).toBe("textLink");
    expect(text.text).toContain(pkg.permalink);

    const files = adaptFilesOnly(pkg);
    expect(files.adapter).toBe("filesOnly");
    expect(files.mediaUrl).toBe("/media/a.jpg");

    const chain = adaptChainCard(pkg);
    expect(chain.adapter).toBe("chainCard");
    expect(chain.kind).toBe("process");
    expect(chain.body).toContain("line-share:process");
    expect(chain.body).toContain("view:process");
    expect(chain.body).toContain("i:1");
    expect(chain.body).toContain("stamp:s1");
    const parsed = parseChainShare(chain.body);
    expect(parsed?.href).toContain("view=process");
    expect(parsed?.stillIndex).toBe(1);
    expect(parsed?.stampId).toBe("s1");

    const quote = adaptQuote({
      ...pkg,
      process: { ...pkg.process!, parentId: "parent-line" },
    });
    expect(quote.adapter).toBe("quote");
    expect(quote.parentId).toBe("parent-line");
  });

  it("maps kinds to chain card kinds", () => {
    expect(shareKindToChainKind("playstrip")).toBe("process");
    expect(shareKindToChainKind("seal")).toBe("chronicle");
    expect(shareKindToChainKind("profile_line")).toBe("line");
  });
});

describe("URL deepening", () => {
  it("parses and builds ?view=&i=&stamp=&state=", () => {
    expect(
      parseShareLandingParams({
        view: "process",
        i: "3",
        stamp: "st-1",
        state: "state-9",
      }),
    ).toEqual({
      view: "process",
      stillIndex: 3,
      stampId: "st-1",
      stateId: "state-9",
    });

    expect(
      deepenMomentHref("abc", {
        view: "playstrip",
        stillIndex: 2,
      }),
    ).toBe("/m/abc?view=playstrip&i=2");

    expect(
      buildShareUrl({
        origin: "https://tryesi.com",
        postId: "abc",
        handle: "nana",
        mode: "process",
        stillIndex: 1,
        stampId: "s1",
      }),
    ).toBe("https://tryesi.com/m/abc?view=process&i=1&stamp=s1");

    expect(
      buildShareUrl({
        origin: "https://tryesi.com",
        postId: "abc",
        handle: "nana",
        mode: "vault",
        projectId: "proj-1",
        vaultHandle: "nana",
        vaultSlug: "canopy",
        vaultVisibility: "public",
      }),
    ).toBe("https://tryesi.com/u/nana/canopy");
  });

  it("encodeChainShare send wiring round-trips deep process href", () => {
    const pkg = buildPostSharePackage({
      postId: "post-abc",
      handle: "ada",
      mode: "process",
      stillIndex: 4,
      stampId: "cell-4",
      caption: "Studio still",
      mediaUrl: "/still.jpg",
      origin: "https://tryesi.com",
    });
    const body = adaptChainCard(pkg).body;
    expect(body).toContain("line-share:process");
    const card = parseChainShare(body);
    expect(card?.kind).toBe("process");
    expect(card?.href).toBe("/m/post-abc?view=process&i=4&stamp=cell-4");
    expect(card?.mediaUrl).toBe("/still.jpg");

    /* Direct encode path used by Send sheet. */
    const raw = encodeChainShare({
      kind: "process",
      id: "post-abc",
      href: pkg.inAppHref,
      caption: "Studio still",
      view: "process",
      stillIndex: 4,
      stampId: "cell-4",
    });
    expect(parseChainShare(raw)?.stillIndex).toBe(4);
  });
});
