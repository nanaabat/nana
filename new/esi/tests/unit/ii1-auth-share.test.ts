import { describe, expect, it } from "vitest";
import { ii1SessionContinueHref, sanitizeIi1Next } from "@/lib/ii1/post-auth";
import { ii1AfterAuthPath, isIi1AuthNext } from "@/lib/auth/ii1-handle";
import { buildShareTargets } from "@/lib/social/share-links";

describe("II.I vs ESI post-auth destinations", () => {
  it("maps ESI homes to the II.I feed", () => {
    expect(sanitizeIi1Next("/")).toBe("/explore");
    expect(sanitizeIi1Next("/workspace")).toBe("/explore");
    expect(sanitizeIi1Next("/dashboard")).toBe("/explore");
    expect(sanitizeIi1Next("/choose-plan")).toBe("/explore");
    expect(sanitizeIi1Next("/ii.i")).toBe("/explore");
  });

  it("keeps II.I deep links", () => {
    expect(sanitizeIi1Next("/explore")).toBe("/explore");
    expect(sanitizeIi1Next("/m/abc")).toBe("/m/abc");
    expect(sanitizeIi1Next("/u/ada")).toBe("/u/ada");
    expect(isIi1AuthNext("/m/abc")).toBe(true);
    expect(isIi1AuthNext("/workspace")).toBe(false);
  });

  it("continues sessions through welcome, not workspace", () => {
    expect(ii1SessionContinueHref("/workspace")).toBe("/welcome?next=%2Fexplore");
    expect(ii1SessionContinueHref("/m/x")).toBe("/welcome?next=%2Fm%2Fx");
  });

  it("sends finished II.I profiles to the feed", () => {
    expect(ii1AfterAuthPath({ onboardingComplete: true, next: "/workspace" })).toBe(
      "/explore",
    );
    expect(ii1AfterAuthPath({ onboardingComplete: true, next: "/m/p1" })).toBe("/m/p1");
    expect(ii1AfterAuthPath({ onboardingComplete: false, next: "/explore" })).toBe(
      "/welcome?next=%2Fexplore",
    );
  });
});

describe("II.I share targets", () => {
  it("includes X, Stories, and Reels for outbound sell", () => {
    const targets = buildShareTargets("https://tryesi.com/m/demo", "hello");
    const channels = targets.map((t) => t.channel);
    expect(channels).toContain("twitter");
    expect(channels).toContain("instagram_story");
    expect(channels).toContain("instagram_reels");
    expect(channels).toContain("tiktok");
    expect(targets.find((t) => t.channel === "twitter")?.surface).toBe("unfurl");
    expect(targets.find((t) => t.channel === "instagram_reels")?.label).toBe("Reels");
  });
});
