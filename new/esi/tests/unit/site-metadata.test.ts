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
    expect(meta.openGraph?.siteName).toBe("Doud");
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

  it("uses www.wedoudin.com as the public metadata origin", () => {
    expect(getSiteMetadataBase().origin).toBe("https://www.wedoudin.com");
  });

  it("exports default site copy and growth path list", () => {
    expect(DEFAULT_SITE_TITLE).toBe("Doud");
    expect(DEFAULT_SITE_DESCRIPTION).toBe(
      "Talk, sketch, and build in the apps you already use. Rewind a mistake. Fast-forward an idea. Nothing is lost.",
    );
    expect(DEFAULT_OG_IMAGE_URL).toBe("https://www.wedoudin.com/opengraph-image");
    expect(DEFAULT_OG_IMAGE_ALT).toBe("Doud is your making buddy.");
    expect(TWITTER_SITE).toBe("@wedoudin");
    expect(GROWTH_OG_PATHS).toContain("/meet-doud");
    expect(GROWTH_OG_PATHS).toContain("/");
  });
});
