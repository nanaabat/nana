import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isBrandProfileSignupHandle } from "@/lib/profile/brand-profile-signup";

describe("brand profile signup ask", () => {
  it("asks only for esi and doud", () => {
    expect(isBrandProfileSignupHandle("esi")).toBe(true);
    expect(isBrandProfileSignupHandle("@esi")).toBe(true);
    expect(isBrandProfileSignupHandle("doud")).toBe(true);
    expect(isBrandProfileSignupHandle("@doud")).toBe(true);
    expect(isBrandProfileSignupHandle("aba")).toBe(false);
    expect(isBrandProfileSignupHandle("esixvv")).toBe(false);
  });

  it("shows one sign-up ask after scroll and does not reopen it", () => {
    const ask = readFileSync(
      join(process.cwd(), "components", "feed", "BrandProfileSignupAsk.tsx"),
      "utf8",
    );
    const view = readFileSync(
      join(process.cwd(), "components", "feed", "PublicProfileView.tsx"),
      "utf8",
    );
    expect(ask).toContain('tab: "signup"');
    expect(ask).toContain("document.addEventListener(\"scroll\"");
    expect(ask).not.toContain("setTimeout");
    expect(ask).not.toContain("Sign in");
    expect(view).toContain("isBrandProfileSignupHandle(profile.handle)");
    expect(view).toContain("!viewerSignedIn && !isOwner");
    expect(view).toContain("<BrandProfileSignupAsk");
  });
});
