import { describe, expect, it } from "vitest";
import {
  isIi1PublicReadPath,
  isMarketingPublicPath,
  vaultAnonHomeRewritePath,
} from "@/lib/auth/marketing-public-paths";

describe("marketing public paths", () => {
  it("lists YC and II.I read routes", () => {
    expect(isMarketingPublicPath("/yc/doud")).toBe(true);
    expect(isMarketingPublicPath("/vault")).toBe(true);
    expect(isMarketingPublicPath("/become-a-doud")).toBe(true);
    expect(isMarketingPublicPath("/sneak-peek")).toBe(true);
    expect(isMarketingPublicPath("/becoming-doud")).toBe(true);
    expect(isMarketingPublicPath("/doudt-click")).toBe(true);
    expect(isMarketingPublicPath("/waitlist")).toBe(true);
    expect(isMarketingPublicPath("/take-back-your-time")).toBe(true);
    expect(isMarketingPublicPath("/meet-doud")).toBe(true);
    expect(isMarketingPublicPath("/about")).toBe(true);
    expect(isMarketingPublicPath("/joindoudcampus")).toBe(true);
    expect(isMarketingPublicPath("/joindoudcampus/pricing")).toBe(true);
    expect(isIi1PublicReadPath("/explore/discover")).toBe(true);
    expect(isIi1PublicReadPath("/explore")).toBe(true);
    expect(isIi1PublicReadPath("/explore/search?q=chair")).toBe(true);
    expect(isIi1PublicReadPath("/u/ada")).toBe(true);
  });

  it("still gates workspace app routes", () => {
    expect(isMarketingPublicPath("/workspace")).toBe(false);
    expect(isMarketingPublicPath("/projects")).toBe(false);
    expect(isMarketingPublicPath("/admin")).toBe(false);
  });

  it("vault anon home rewrites to the public vault index", () => {
    expect(vaultAnonHomeRewritePath()).toBe("/vault");
  });
});
