import { describe, expect, it } from "vitest";
import { isIi1FrontDoor, ii1FrontDoorDestination } from "@/lib/auth/ii1-entry";
import { ii1AfterAuthPath, isIi1AuthNext, sanitizeIi1Handle } from "@/lib/auth/ii1-handle";
import { canShowIi1Fork, II1_FORK_LABEL, ii1ForkSignInHref } from "@/lib/ii1/fork-copy";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";

describe("II.I front door", () => {
  it("treats the product host apex and brand paths as the door", () => {
    expect(isIi1FrontDoor("ii.tryesi.com", "/")).toBe(true);
    expect(isIi1FrontDoor("tryesi.com", "/ii.i")).toBe(true);
    expect(isIi1FrontDoor("tryesi.com", "/II.I")).toBe(true);
    expect(isIi1FrontDoor("localhost", "/ii")).toBe(true);
    expect(isIi1FrontDoor("tryesi.com", "/")).toBe(false);
    expect(isIi1FrontDoor("tryesi.com", "/explore")).toBe(false);
    expect(isIi1FrontDoor("tryesi.com", "/u/turkson")).toBe(false);
  });

  it("sends unsigned visitors to welcome and sessions to the feed", () => {
    expect(ii1FrontDoorDestination(false)).toBe("/welcome");
    expect(ii1FrontDoorDestination(true)).toBe("/explore");
  });
});

describe("II.I handle + auth next", () => {
  it("sanitizes handles", () => {
    expect(sanitizeIi1Handle("@Lily_01")).toBe("lily_01");
    expect(sanitizeIi1Handle("ab")).toBe(null);
    expect(sanitizeIi1Handle("not a handle")).toBe(null);
  });

  it("treats explore and welcome as II.I auth destinations", () => {
    expect(isIi1AuthNext("/explore")).toBe(true);
    expect(isIi1AuthNext("/welcome")).toBe(true);
    expect(isIi1AuthNext("/m/abc")).toBe(true);
    expect(isIi1AuthNext("/u/turkson")).toBe(true);
    expect(isIi1AuthNext("/workspace")).toBe(false);
    expect(isIi1AuthNext("/choose-plan")).toBe(false);
  });

  it("returns guests to the post they opened after auth", () => {
    expect(ii1AfterAuthPath({ onboardingComplete: true, next: "/m/abc" })).toBe("/m/abc");
    expect(ii1AfterAuthPath({ onboardingComplete: true, next: "/u/lily" })).toBe("/u/lily");
    expect(ii1AfterAuthPath({ onboardingComplete: false, next: "/m/abc" })).toBe(
      "/welcome?next=%2Fm%2Fabc",
    );
    expect(ii1WelcomeHref({ tab: "signup", next: "/m/abc" })).toBe(
      "/welcome?tab=signup&next=%2Fm%2Fabc",
    );
  });
});

describe("II.I Fork copy", () => {
  it("is the single word Fork", () => {
    expect(II1_FORK_LABEL).toBe("Fork");
    expect(II1_FORK_LABEL.includes("vault")).toBe(false);
    expect(ii1ForkSignInHref()).toBe("/welcome?tab=signin&next=%2Fexplore");
    expect(canShowIi1Fork({ isDemo: true, isOwn: false })).toBe(false);
    expect(canShowIi1Fork({ isDemo: false, isOwn: true })).toBe(false);
    expect(canShowIi1Fork({ isDemo: false, isOwn: false })).toBe(true);
  });
});
