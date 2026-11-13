import { describe, expect, it } from "vitest";
import {
  DEFAULT_OG_IMAGE_ALT,
  DEFAULT_OG_IMAGE_HEIGHT,
  DEFAULT_OG_IMAGE_URL,
  DEFAULT_OG_IMAGE_WIDTH,
  DEFAULT_SITE_DESCRIPTION,
  DEFAULT_SITE_TITLE,
  GROWTH_OG_PATHS,
  TWITTER_SITE,
  buildPageMetadata,
  getSiteMetadataBase,
} from "@/lib/seo/site-metadata";

describe("site-metadata", () => {
  it("builds OG + Twitter fields for a growth path", () => {
    const meta = buildPageMetadata({
      title: "Careers · Esi",
      description: "Build the design time machine with us.",
      path: "/careers",
    });

    expect(meta.title).toBe("Careers · Esi");
    expect(meta.description).toContain("design time machine");
    expect(meta.alternates?.canonical).toBe("/careers");
    expect(meta.openGraph?.siteName).toBe("Esi");
    expect(meta.openGraph?.url).toBe("/careers");
    const image = {
      url: DEFAULT_OG_IMAGE_URL,
      width: DEFAULT_OG_IMAGE_WIDTH,
      height: DEFAULT_OG_IMAGE_HEIGHT,
      alt: DEFAULT_OG_IMAGE_ALT,
    };
    expect(meta.openGraph?.images).toEqual([image]);
    expect(meta.twitter?.card).toBe("summary_large_image");
    expect(meta.twitter?.site).toBe(TWITTER_SITE);
    expect(meta.twitter?.images).toEqual([image]);
  });

  it("supports noIndex for private growth portals", () => {
    const meta = buildPageMetadata({
      title: "Lead · Esi",
      description: "Head Lead portal",
      path: "/lead",
      noIndex: true,
    });
    expect(meta.robots).toEqual({ index: false, follow: false });
  });

  it("defaults metadataBase to esixvv.com without NEXT_PUBLIC_APP_URL", () => {
    const prev = process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.NEXT_PUBLIC_APP_URL;
    expect(getSiteMetadataBase().origin).toBe("https://esixvv.com");
    if (prev !== undefined) process.env.NEXT_PUBLIC_APP_URL = prev;
  });

  it("sends a stale tryesi.com app URL to esixvv.com", () => {
    const prev = process.env.NEXT_PUBLIC_APP_URL;
    process.env.NEXT_PUBLIC_APP_URL = "https://tryesi.com";
    expect(getSiteMetadataBase().origin).toBe("https://esixvv.com");
    if (prev === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
    else process.env.NEXT_PUBLIC_APP_URL = prev;
  });

  it("exports default site copy and growth path list", () => {
    expect(DEFAULT_SITE_TITLE).toBe("doud. make it real, faster.");
    expect(DEFAULT_SITE_DESCRIPTION).toBe(
      "Rewind and fast forward for physical creation, from sketch to CAD to sim to fab. Join the waitlist.",
    );
    expect(DEFAULT_OG_IMAGE_URL).toBe("https://esixvv.com/brand/doud-og.png");
    expect(DEFAULT_OG_IMAGE_ALT).toBe("make it real. faster. — doud");
    expect(TWITTER_SITE).toBe("@wedoudin");
    expect(GROWTH_OG_PATHS).toContain("/join-beta");
    expect(GROWTH_OG_PATHS).toContain("/");
  });
});
