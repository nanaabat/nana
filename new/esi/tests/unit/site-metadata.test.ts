import { describe, expect, it } from "vitest";
import {
  DEFAULT_OG_IMAGE_PATH,
  DEFAULT_SITE_DESCRIPTION,
  DEFAULT_SITE_TITLE,
  GROWTH_OG_PATHS,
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
    expect(meta.openGraph?.images).toEqual([{ url: DEFAULT_OG_IMAGE_PATH }]);
    expect(meta.twitter?.card).toBe("summary_large_image");
    expect(meta.twitter?.images).toEqual([DEFAULT_OG_IMAGE_PATH]);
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

  it("defaults metadataBase to tryesi.com without NEXT_PUBLIC_APP_URL", () => {
    const prev = process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.NEXT_PUBLIC_APP_URL;
    expect(getSiteMetadataBase().origin).toBe("https://tryesi.com");
    if (prev !== undefined) process.env.NEXT_PUBLIC_APP_URL = prev;
  });

  it("exports default site copy and growth path list", () => {
    expect(DEFAULT_SITE_TITLE).toBe("Doud: rewind your whole making process");
    expect(DEFAULT_SITE_DESCRIPTION).toBe(
      "Rewind and fast-forward every version of what you make, from sketch to CAD to fabrication. Join the Doud waitlist.",
    );
    expect(GROWTH_OG_PATHS).toContain("/join-beta");
    expect(GROWTH_OG_PATHS).toContain("/");
  });
});
