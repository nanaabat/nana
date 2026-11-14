import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  NANA_PAGE_DESCRIPTION,
  NANA_PAGE_TITLE,
  NANA_ROLE,
  nanaAbout,
  nanaContacts,
  nanaOtherProjects,
  nanaPresentations,
  nanaRecognition,
  nanaResearch,
  nanaWriting,
} from "@/content/nana-aba-turkson";
import { canonicalWebOrigin } from "@/lib/auth/canonical-web-origin";
import {
  ESI_AUTH_REDIRECT_WILDCARDS,
  doudExperienceRedirectUrl,
  marketingApexRedirectUrl,
  nanaAbaTurksonOnlyPageUrl,
  nanaAbaTurksonWwwRedirectUrl,
} from "@/lib/config/public-hosts";

const esiRoot = path.resolve(__dirname, "../..");

const HOME = "https://nanaabaturkson.com/";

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

  it("sends every old path on the apex home and leaves other hosts alone", () => {
    expect(nanaAbaTurksonOnlyPageUrl(new URL("https://nanaabaturkson.com/"))).toBeNull();
    for (const path of [
      "/work",
      "/work/",
      "/work/ooo",
      "/work/findibot",
      "/work/unduesun",
      "/research",
      "/writing",
      "/writing/local-vs-global-differential-privacy",
      "/features",
      "/about",
      "/login",
      "/auth/callback",
      "/waitlist",
    ]) {
      expect(nanaAbaTurksonOnlyPageUrl(new URL(`https://nanaabaturkson.com${path}`))?.href).toBe(HOME);
    }
    expect(nanaAbaTurksonOnlyPageUrl(new URL("https://nanaabaturkson.com/?error_code=1"))?.href).toBe(HOME);
    expect(nanaAbaTurksonOnlyPageUrl(new URL("https://nanaabaturkson.com/work/ooo?error_code=1"))?.href).toBe(
      HOME,
    );
    expect(nanaAbaTurksonOnlyPageUrl(new URL("https://www.nanaabaturkson.com/login"))).toBeNull();
    expect(nanaAbaTurksonOnlyPageUrl(new URL("https://esixvv.com/work"))).toBeNull();
    expect(nanaAbaTurksonOnlyPageUrl(new URL("https://www.esixvv.com/about"))).toBeNull();
    expect(nanaAbaTurksonOnlyPageUrl(new URL("https://wedoudin.com/about"))).toBeNull();
    expect(nanaAbaTurksonOnlyPageUrl(new URL("https://vault.tryesi.com/work/ooo"))).toBeNull();
    expect(nanaAbaTurksonOnlyPageUrl(new URL("https://ii.tryesi.com/"))).toBeNull();
    expect(nanaAbaTurksonOnlyPageUrl(new URL("https://legacy.tryesi.com/about"))).toBeNull();
  });

  it("is not on the GoTrue redirect allow list", () => {
    const joined = ESI_AUTH_REDIRECT_WILDCARDS.join("\n");
    expect(joined).not.toContain("nanaabaturkson.com");
    const gotrue = readFileSync(path.join(esiRoot, "scripts/sync-aws-gotrue-redirects.mjs"), "utf8");
    const supabase = readFileSync(path.join(esiRoot, "scripts/sync-supabase-auth-urls.mjs"), "utf8");
    expect(gotrue).not.toContain("nanaabaturkson.com");
    expect(supabase).not.toContain("nanaabaturkson.com");
  });

  it("keeps one page, the exact title, and sign-in off this host", () => {
    expect(NANA_PAGE_TITLE).toBe("Nana Aba Aprewa Turkson");
    expect(NANA_PAGE_DESCRIPTION).toBe(
      "Nana Aba Turkson is a programmer, engineer, and designer developing computational memory systems and experience engines for autonomous homes.",
    );
    const page = readFileSync(
      path.join(esiRoot, "components/nana-aba-turkson/NanaAbaTurksonPage.tsx"),
      "utf8",
    );
    expect(page).toContain("Research & Technical Work");
    expect(page).toContain("Other Projects");
    expect(page).toContain("Presentations & Features");
    expect(page).not.toMatch(/<button|nat-card|nat-nav|Explore My Work|About Me/);
    expect(page).not.toMatch(/getCurrentUser|waitlist|sign in|Sign in|GoTrue|google/i);
    const css = readFileSync(path.join(esiRoot, "components/nana-aba-turkson/archive.css"), "utf8");
    expect(css).toContain("#ffffff");
    expect(css).toContain("#171717");
    expect(css).toContain("#2563eb");
    expect(css).not.toMatch(/gradient|box-shadow|transition|animation|@keyframes/);
    const home = readFileSync(path.join(esiRoot, "app/page.tsx"), "utf8");
    const hostCheck = home.indexOf("if (isNanaAbaTurksonHost(host))");
    const session = home.indexOf("getCurrentUser()");
    expect(hostCheck).toBeGreaterThan(-1);
    expect(session).toBeGreaterThan(hostCheck);
    expect(home).toContain("NANA_PAGE_TITLE");
    expect(home).toContain("NANA_PAGE_DESCRIPTION");
    for (const gone of [
      "app/work/page.tsx",
      "app/work/[slug]/page.tsx",
      "app/research/page.tsx",
      "app/writing/page.tsx",
      "app/writing/[slug]/page.tsx",
      "app/features/page.tsx",
      "components/nana-aba-turkson/ProjectCard.tsx",
      "components/nana-aba-turkson/ArchiveShell.tsx",
    ]) {
      expect(existsSync(path.join(esiRoot, gone))).toBe(false);
    }
    const about = readFileSync(path.join(esiRoot, "app/about/page.tsx"), "utf8");
    expect(about).toContain("FounderStoryPage");
    expect(about).toContain("isNanaAbaTurksonHost");
    expect(about).toContain('permanentRedirect("https://nanaabaturkson.com/")');
  });

  it("publishes the supplied lines and no invented project links", () => {
    expect(NANA_ROLE).toBe("Programmer · Engineer · Designer");
    expect(nanaContacts.map((link) => link.href)).toEqual([
      "https://github.com/nanaabat",
      "mailto:turkson.nanaabaa@gmail.com",
    ]);
    expect(nanaAbout).toEqual([
      "I'm Nana Aba Turkson, a programmer, engineer, and designer interested in building software and physical systems.",
      "I studied computer science at Mount Holyoke College and architecture at Harvard University's Graduate School of Design. My work spans computer systems, robotics, artificial intelligence, electronics, game development, and architecture.",
      "I'm currently developing computational memory systems for physical creation and experience engines that power autonomous homes.",
    ]);
    expect(nanaResearch.map((entry) => entry.title)).toEqual([
      "OOO — Computational Memory for Physical Creation",
      "Findibot — Soft Robotics for Malaria Research",
      "Operating Systems — CPU Scheduling",
      "Camera Design & Build",
      "Hardware Sensor Project",
      "Form Farms — Architecture That Supports Farming",
    ]);
    expect(nanaResearch.find((entry) => entry.title.startsWith("OOO"))?.links).toEqual([
      { label: "Esi", href: "https://tryesi.com" },
    ]);
    expect(nanaResearch.find((entry) => entry.title.startsWith("Form Farms"))?.links).toEqual([]);
    expect(nanaOtherProjects.map((project) => [project.name, project.href ?? ""])).toEqual([
      ["Asteroids", "https://github.com/CS225-MHC/asteroids-team-laika"],
      ["Tennis Minton", "https://devpost.com/software/tennis-minton"],
      ["C-S", "https://devpost.com/software/c-s"],
      ["Chief", ""],
      ["KorailKahini", ""],
      ["The Black Pan Pan", ""],
      ["Robotic Arm Control", "https://github.com/nanaabat/robotic-arm-follow"],
      ["Humanoid Robotics", "https://github.com/nanaabat/poppy-humanoid-robot-control"],
      ["Machine Learning", "https://github.com/nanaabat/pytorch-implementation"],
      ["Deep Learning", "https://github.com/nanaabat/deep-learning-v2-pytorch"],
      ["Differential Privacy", "https://github.com/nanaabat/secure-and-private-ai"],
      ["Cryptography", "https://github.com/nanaabat/cryptography_strategy"],
      ["Arduino", "https://github.com/nanaabat/arduino"],
      ["Guess the Movie", "https://github.com/nanaabat/guess-the-movie-game"],
    ]);
    expect(nanaWriting).toEqual([
      {
        title: "Local vs. Global Differential Privacy",
        href: "https://medium.com/@nanaabat/local-vs-global-differential-privacy-1edd696755fb",
        sentence: "An article explaining two approaches to differential privacy.",
      },
    ]);
    expect(nanaPresentations.map((item) => item.text)).toEqual([
      "Microsoft Windows Insider: Meet the Insider Using Robotics to Fight Malaria",
      "Mount Holyoke College Senior Symposium",
      "Hampshire College Senior Final Project Presentation",
      "IEEE RoboSoft Undergraduate Workshop — Findibot research presentation.",
    ]);
    expect(nanaPresentations[3]?.href).toBeUndefined();
    expect(nanaRecognition).toEqual([
      "2026 — Harvard GSD Plimpton-Poorvu Design Prize, Third Place.",
      "2025 — FHLBank Boston Affordable Housing Development Competition, Third Place.",
      "2024–2025 — Harvard GSD Plimpton-Poorvu Design Prize, Finalist.",
      "2023 — FHLBank Boston Affordable Housing Development Competition, Honorable Mention.",
      "2023 — Joseph Skinner Fellowship.",
      "2022–2026 — Harvard GSD Dean's Merit Award and Master of Architecture Merit Award.",
      "2021 — Microsoft Game Idea Challenge, Winner.",
      "2021 — Adobe Research Women-in-Technology Scholarship.",
      "2021 — VMware RISE Scholarship.",
      "2020 — Facebook Above & Beyond CS Fellowship.",
      "2020 — AnitaB.org Scholar.",
      "2019 — Generation Google Scholarship, Selected (Declined).",
      "2019 — Goldman Sachs Women in Leadership Fellowship.",
      "2018 — Facebook/Udacity PyTorch Scholarship.",
      "2018 — Forté Rising Star.",
      "2017–2018 — HackHolyoke Hackathon, Third Place.",
    ]);
  });
});
