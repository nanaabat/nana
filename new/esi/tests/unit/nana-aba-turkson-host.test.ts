import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { nanaAbaTurkson } from "@/content/nana-aba-turkson";
import { canonicalWebOrigin } from "@/lib/auth/canonical-web-origin";
import {
  ESI_AUTH_REDIRECT_WILDCARDS,
  doudExperienceRedirectUrl,
  marketingApexRedirectUrl,
  nanaAbaTurksonOnlyPageUrl,
  nanaAbaTurksonWwwRedirectUrl,
} from "@/lib/config/public-hosts";

const esiRoot = path.resolve(__dirname, "../..");

describe("nanaabaturkson.com", () => {
  it("308s www to the apex and does not send the host to esixvv or wedoudin", () => {
    const www = nanaAbaTurksonWwwRedirectUrl(new URL("http://www.nanaabaturkson.com/login?next=/workspace"));
    expect(www?.toString()).toBe("https://nanaabaturkson.com/login?next=/workspace");
    expect(nanaAbaTurksonWwwRedirectUrl(new URL("https://nanaabaturkson.com/"))).toBeNull();
    expect(marketingApexRedirectUrl(new URL("https://nanaabaturkson.com/"))).toBeNull();
    expect(marketingApexRedirectUrl(new URL("https://www.nanaabaturkson.com/"))).toBeNull();
    expect(doudExperienceRedirectUrl(new URL("https://nanaabaturkson.com/waitlist"))).toBeNull();
    expect(doudExperienceRedirectUrl(new URL("https://www.nanaabaturkson.com/yc/doud"))).toBeNull();
    expect(canonicalWebOrigin("https://nanaabaturkson.com")).toBe("https://nanaabaturkson.com");
    expect(canonicalWebOrigin("https://www.nanaabaturkson.com")).toBe("https://www.nanaabaturkson.com");
  });

  it("serves only the apex page", () => {
    expect(nanaAbaTurksonOnlyPageUrl(new URL("https://nanaabaturkson.com/"))).toBeNull();
    expect(nanaAbaTurksonOnlyPageUrl(new URL("https://nanaabaturkson.com/login"))?.toString()).toBe(
      "https://nanaabaturkson.com/",
    );
    expect(nanaAbaTurksonOnlyPageUrl(new URL("https://nanaabaturkson.com/auth/callback"))?.href).toBe(
      "https://nanaabaturkson.com/",
    );
    expect(nanaAbaTurksonOnlyPageUrl(new URL("https://nanaabaturkson.com/waitlist"))?.href).toBe(
      "https://nanaabaturkson.com/",
    );
    expect(nanaAbaTurksonOnlyPageUrl(new URL("https://nanaabaturkson.com/?error_code=1"))?.href).toBe(
      "https://nanaabaturkson.com/",
    );
    expect(nanaAbaTurksonOnlyPageUrl(new URL("https://www.nanaabaturkson.com/login"))).toBeNull();
  });

  it("is not on the GoTrue redirect allow list", () => {
    const joined = ESI_AUTH_REDIRECT_WILDCARDS.join("\n");
    expect(joined).not.toContain("nanaabaturkson.com");
    const gotrue = readFileSync(path.join(esiRoot, "scripts/sync-aws-gotrue-redirects.mjs"), "utf8");
    const supabase = readFileSync(path.join(esiRoot, "scripts/sync-supabase-auth-urls.mjs"), "utf8");
    expect(gotrue).not.toContain("nanaabaturkson.com");
    expect(supabase).not.toContain("nanaabaturkson.com");
  });

  it("keeps three editable sections with honest empty states and no invented lines", () => {
    expect(nanaAbaTurkson.name).toBe("Nana Aba Turkson");
    expect(nanaAbaTurkson.sections.map((section) => section.title)).toEqual([
      "Achieved",
      "Done",
      "Thoughts",
    ]);
    for (const section of nanaAbaTurkson.sections) {
      expect(section.items).toEqual([]);
      expect(section.empty.length).toBeGreaterThan(0);
      expect(section.empty.toLowerCase()).not.toContain("lorem");
    }
    const page = readFileSync(
      path.join(esiRoot, "components/nana-aba-turkson/NanaAbaTurksonPage.tsx"),
      "utf8",
    );
    expect(page).not.toMatch(/getCurrentUser|waitlist|sign in|Sign in|GoTrue|google/i);
    const home = readFileSync(path.join(esiRoot, "app/page.tsx"), "utf8");
    const hostCheck = home.indexOf("if (isNanaAbaTurksonHost(host))");
    const session = home.indexOf("getCurrentUser()");
    expect(hostCheck).toBeGreaterThan(-1);
    expect(session).toBeGreaterThan(hostCheck);
  });
});
