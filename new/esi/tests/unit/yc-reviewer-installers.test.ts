import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { getEsiSiteFooterSections } from "@/components/site/site-footer";
import {
  storeZip,
  YC_DOUD_DOWNLOAD_PATH,
  YC_DOUD_ILLUSTRATOR_ENTRY,
  YC_DOUD_RHINO_ENTRY,
} from "@/lib/yc/reviewer-installers";

function centralNames(zip: Buffer): string[] {
  const eocd = zip.length - 22;
  expect(zip.readUInt32LE(eocd)).toBe(0x06054b50);
  const count = zip.readUInt16LE(eocd + 10);
  let offset = zip.readUInt32LE(eocd + 16);
  const names: string[] = [];
  for (let i = 0; i < count; i++) {
    expect(zip.readUInt32LE(offset)).toBe(0x02014b50);
    const nameLen = zip.readUInt16LE(offset + 28);
    const extraLen = zip.readUInt16LE(offset + 30);
    const commentLen = zip.readUInt16LE(offset + 32);
    names.push(zip.subarray(offset + 46, offset + 46 + nameLen).toString("utf8"));
    offset += 46 + nameLen + extraLen + commentLen;
  }
  return names;
}

describe("YC reviewer installer bundle", () => {
  it("stores both installer zips and no session config", () => {
    const rhino = readFileSync(join(process.cwd(), "data", "rhino-beta", "rhino8.zip"));
    const illustrator = readFileSync(
      join(process.cwd(), "data", "illustrator-beta", "echo-illustrator-cep.zip"),
    );
    const zip = storeZip([
      { name: YC_DOUD_RHINO_ENTRY, data: rhino },
      { name: YC_DOUD_ILLUSTRATOR_ENTRY, data: illustrator },
    ]);

    expect(centralNames(zip)).toEqual([YC_DOUD_RHINO_ENTRY, YC_DOUD_ILLUSTRATOR_ENTRY]);
    expect(centralNames(zip).join("\n")).not.toMatch(/config\.json|accessToken/);
  });

  it("points the reviewer page at the public bundle, not signed-in setup", () => {
    const page = readFileSync(join(process.cwd(), "app", "yc", "doud", "page.tsx"), "utf8");
    const headline = readFileSync(
      join(process.cwd(), "components", "brand", "DoudGotYouHeadline.tsx"),
      "utf8",
    );
    const waitlist = readFileSync(
      join(process.cwd(), "components", "pricing", "WaitlistGotYou.tsx"),
      "utf8",
    );
    const joinForm = readFileSync(
      join(process.cwd(), "components", "pricing", "WaitlistJoin.tsx"),
      "utf8",
    );
    const referral = readFileSync(join(process.cwd(), "lib", "waitlist", "referral.ts"), "utf8");
    const motion = readFileSync(join(process.cwd(), "app", "got-you.css"), "utf8");
    const route = readFileSync(
      join(process.cwd(), "app", "api", "yc", "doud", "download", "route.ts"),
      "utf8",
    );
    expect(page).toContain("YC_DOUD_DOWNLOAD_PATH");
    expect(headline).toContain("esi-gotyou__do");
    expect(headline).toContain(">DO</span>");
    expect(headline).toContain("esi-gotyou__u");
    expect(headline).toContain(">U</span>");
    expect(headline).toContain("esi-gotyou__d");
    expect(headline).toContain(">D</span>");
    expect(headline).toContain(">oud got you</span>");
    expect(motion).toContain("@keyframes esi-gotyou-do");
    expect(motion).toContain("@keyframes esi-gotyou-u");
    expect(motion).toContain("@keyframes esi-gotyou-d");
    expect(motion).toContain("@keyframes esi-gotyou-rest");
    expect(motion).toContain("prefers-reduced-motion");
    expect(motion).toContain("animation-iteration-count: infinite");
    expect(motion).toContain("animation-duration: 4.5s");
    expect(joinForm).toContain("Invite 3 friends to move up the line.");
    expect(referral).toContain("Invite 3 friends to move up the line.");
    expect(joinForm).toContain("share_url");
    expect(page).toContain("DoudGotYouHeadline");
    expect(waitlist).toContain("DoudGotYouHeadline");
    expect(waitlist).toContain("WaitlistJoin");
    expect(waitlist).not.toContain("Future tiers");
    expect(joinForm).toContain('"Join"');
    expect(joinForm).toContain("Get on the list");
    expect(joinForm).toContain("/api/waitlist");
    expect(page).not.toContain("One download, both installers.");
    expect(page).toContain("vaultAnonHomeRewritePath()");
    expect(page).toContain("DOUDING_PATH");
    expect(page).toContain("DOUD_TRAVEL_PATH");
    expect(page).not.toContain("/login");
    expect(page).not.toContain("https://vault.tryesi.com");
    expect(YC_DOUD_DOWNLOAD_PATH).toBe("/api/yc/doud/download");
    expect(page).not.toContain("/api/rhino/setup");
    expect(page).not.toContain("/api/illustrator/setup");
    expect(route).not.toContain("getCurrentUser");
    expect(route).not.toContain("requireOooBetaAccess");
    expect(route).not.toContain("accessToken");

    const hrefs = getEsiSiteFooterSections("review").flatMap((section) =>
      section.links.map((link) => link.href),
    );
    expect(hrefs).toContain(YC_DOUD_DOWNLOAD_PATH);
    expect(hrefs).toContain("/vault");
    expect(hrefs).toContain("/explore");
    expect(hrefs).toContain("/explore/discover");
    expect(hrefs).not.toContain("/dood");
    expect(hrefs).not.toContain("/studio");
    expect(hrefs).not.toContain("/dashboard");
    expect(hrefs).not.toContain("#faq");
    expect(hrefs).not.toContain("/login");
    expect(hrefs).not.toContain("/begin");
    expect(hrefs).not.toContain("https://vault.tryesi.com");
  });
});
