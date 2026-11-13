import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { nanaAbaTurkson, projectBySlug, selectedProjects } from "@/content/nana-aba-turkson";
import { canonicalWebOrigin } from "@/lib/auth/canonical-web-origin";
import { instagramEmbedSrc } from "@/lib/nana-aba-turkson/embed";
import {
  ESI_AUTH_REDIRECT_WILDCARDS,
  doudExperienceRedirectUrl,
  marketingApexRedirectUrl,
  nanaAbaTurksonOnlyPageUrl,
  nanaAbaTurksonWwwRedirectUrl,
} from "@/lib/config/public-hosts";

const esiRoot = path.resolve(__dirname, "../..");

const KNOWN_INSTAGRAM = [
  "https://www.instagram.com/reel/CcgB40Mglfn/",
  "https://www.instagram.com/p/CdO8rbTJwIs/",
  "https://www.instagram.com/p/CaIRLx3pP6r/",
  "https://www.instagram.com/reel/CiLFbWEAe26/",
];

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

  it("serves the archive and sends product paths home", () => {
    expect(nanaAbaTurksonOnlyPageUrl(new URL("https://nanaabaturkson.com/"))).toBeNull();
    expect(nanaAbaTurksonOnlyPageUrl(new URL("https://nanaabaturkson.com/work"))).toBeNull();
    expect(nanaAbaTurksonOnlyPageUrl(new URL("https://nanaabaturkson.com/work/ooo"))).toBeNull();
    expect(nanaAbaTurksonOnlyPageUrl(new URL("https://nanaabaturkson.com/research"))).toBeNull();
    expect(nanaAbaTurksonOnlyPageUrl(new URL("https://nanaabaturkson.com/writing"))).toBeNull();
    expect(
      nanaAbaTurksonOnlyPageUrl(
        new URL("https://nanaabaturkson.com/writing/local-vs-global-differential-privacy"),
      ),
    ).toBeNull();
    expect(nanaAbaTurksonOnlyPageUrl(new URL("https://nanaabaturkson.com/features"))).toBeNull();
    expect(nanaAbaTurksonOnlyPageUrl(new URL("https://nanaabaturkson.com/about"))).toBeNull();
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
    expect(nanaAbaTurksonOnlyPageUrl(new URL("https://nanaabaturkson.com/work/ooo?error_code=1"))?.href).toBe(
      "https://nanaabaturkson.com/work/ooo",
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

  it("keeps the homepage exact and the archive off the product sign-in", () => {
    expect(nanaAbaTurkson.name).toBe("Nana Aba Aprewa Turkson");
    expect(nanaAbaTurkson.thesis).toBe("I build things to understand how they work.");
    expect(nanaAbaTurkson.disciplines).toBe(
      "Computer science, robotics, electronics, architecture, and everything in between.",
    );
    expect(selectedProjects().map((project) => project.title)).toEqual([
      "OOO",
      "Findibot",
      "Camera Design & Build",
      "Unduesun",
      "KorailKahini",
      "The Black Pan Pan",
      "Form Farms",
      "Aprewa Turkson",
    ]);
    const page = readFileSync(
      path.join(esiRoot, "components/nana-aba-turkson/NanaAbaTurksonPage.tsx"),
      "utf8",
    );
    expect(page).toContain("Explore My Work");
    expect(page).toContain("About Me");
    expect(page).not.toMatch(/getCurrentUser|waitlist|sign in|Sign in|GoTrue|google/i);
    const home = readFileSync(path.join(esiRoot, "app/page.tsx"), "utf8");
    const hostCheck = home.indexOf("if (isNanaAbaTurksonHost(host))");
    const session = home.indexOf("getCurrentUser()");
    expect(hostCheck).toBeGreaterThan(-1);
    expect(session).toBeGreaterThan(hostCheck);
    const work = readFileSync(path.join(esiRoot, "app/work/page.tsx"), "utf8");
    expect(work).toContain("assertNanaArchiveHost");
    const about = readFileSync(path.join(esiRoot, "app/about/page.tsx"), "utf8");
    expect(about).toContain("FounderStoryPage");
    expect(about).toContain("isNanaAbaTurksonHost");
  });

  it("publishes only documented project facts", () => {
    const slugs = nanaAbaTurkson.projects.map((project) => project.slug);
    expect(slugs).toEqual([
      "ooo",
      "findibot",
      "camera-design-build",
      "unduesun",
      "korailkahini",
      "the-black-pan-pan",
      "form-farms",
      "aprewa-turkson",
      "tennis-minton",
      "c-s",
      "revive-farms",
    ]);
    const findibot = JSON.stringify(projectBySlug("findibot"));
    expect(findibot).toContain("did not fabricate a functioning microscopic biomedical robot");
    expect(findibot).toContain("macroscopic soft robotic actuator");
    const unduesun = JSON.stringify(projectBySlug("unduesun"));
    expect(unduesun).toContain("not commercially released");
    expect(unduesun).toContain("not find sufficient market demand");
    const cs = projectBySlug("c-s");
    expect(cs?.technologies).toEqual(["Arduino"]);
    expect(cs?.collaborators).toEqual(["N. A. Turkson", "Kiana Bauer", "amaneel101", "Deanna Thomas"]);
    expect(JSON.stringify(cs)).toContain("HackHolyoke");
    expect(JSON.stringify(cs)).not.toContain("TCS34725");
    expect(JSON.stringify(cs)).not.toContain("Squarewear");
    const ooo = projectBySlug("ooo");
    expect(ooo?.links?.map((link) => link.href)).toEqual(["https://esixvv.com", "https://wedoudin.com"]);
    expect(nanaAbaTurkson.articles.map((article) => article.title)).toEqual([
      "Local vs. Global Differential Privacy",
    ]);
    expect(nanaAbaTurkson.about.closing).toBe("I want to build things that haven't existed before.");

    const blob = JSON.stringify(nanaAbaTurkson);
    const instagram = blob.match(/https:\/\/www\.instagram\.com\/[^"]+/g) ?? [];
    expect([...new Set(instagram)].sort()).toEqual([...KNOWN_INSTAGRAM].sort());
    for (const href of KNOWN_INSTAGRAM) {
      expect(instagramEmbedSrc(href)).toMatch(/\/embed$/);
    }
    expect(instagramEmbedSrc("https://www.instagram.com/invented/")).toBeNull();
  });
});
