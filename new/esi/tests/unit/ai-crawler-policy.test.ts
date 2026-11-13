import { describe, expect, it } from "vitest";
import {
  isAiTrainingCrawler,
  isBlockedProductSourcePath,
  isHarvestableClientSourcePath,
  isImplementationProbeQuery,
  isNonProductionIndexHost,
  isSharePreviewCrawler,
  pathNeedsNoIndex,
} from "@/lib/security/ai-crawlers";

describe("ai crawler policy", () => {
  it("detects known AI training bots", () => {
    expect(isAiTrainingCrawler("Mozilla/5.0 GPTBot/1.0")).toBe(true);
    expect(isAiTrainingCrawler("ClaudeBot")).toBe(true);
    expect(isAiTrainingCrawler("Google-Extended")).toBe(true);
    expect(isAiTrainingCrawler("CCBot/2.0")).toBe(true);
    expect(isAiTrainingCrawler("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(false);
    expect(isAiTrainingCrawler("Mozilla/5.0 (compatible; GoogleOther)")).toBe(true);
    expect(isAiTrainingCrawler("Claude-SearchBot")).toBe(true);
    expect(isAiTrainingCrawler("Mozilla/5.0 Chrome/120")).toBe(false);
  });

  it("lets X, Instagram, and iMessage preview bots fetch /m posts", () => {
    expect(
      isSharePreviewCrawler(
        "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
      ),
    ).toBe(true);
    expect(isAiTrainingCrawler("facebookexternalhit/1.1")).toBe(false);
    expect(isAiTrainingCrawler("Twitterbot/1.0")).toBe(false);
    expect(isAiTrainingCrawler("FacebookBot/1.0")).toBe(true);
    expect(isAiTrainingCrawler("Facebot")).toBe(false);
    expect(isSharePreviewCrawler("Facebot")).toBe(true);
    expect(isAiTrainingCrawler("Mozilla/5.0 (compatible; Bytespider)")).toBe(true);
  });

  it("blocks generative source files under /product", () => {
    expect(isBlockedProductSourcePath("/product/chapters/prompt-fork.txt")).toBe(true);
    expect(isBlockedProductSourcePath("/product/game-world/_soul.json")).toBe(true);
    expect(isBlockedProductSourcePath("/product/chapters/README.md")).toBe(true);
    expect(isBlockedProductSourcePath("/product/chapters/fork.png")).toBe(false);
    expect(isBlockedProductSourcePath("/product/chapters/fork.mp4")).toBe(false);
  });

  it("marks private paths noindex", () => {
    expect(pathNeedsNoIndex("/admin")).toBe(true);
    expect(pathNeedsNoIndex("/api/explore/feed")).toBe(true);
    expect(pathNeedsNoIndex("/studio")).toBe(true);
    expect(pathNeedsNoIndex("/")).toBe(false);
    expect(pathNeedsNoIndex("/careers")).toBe(false);
    expect(pathNeedsNoIndex("/ii.i")).toBe(true);
    expect(pathNeedsNoIndex("/ii")).toBe(true);
    expect(pathNeedsNoIndex("/m/abc")).toBe(false);
    expect(pathNeedsNoIndex("/m/")).toBe(false);
    expect(pathNeedsNoIndex("/explore/line/l/abc-123")).toBe(false);
    expect(pathNeedsNoIndex("/explore/line")).toBe(true);
    expect(pathNeedsNoIndex("/_next/static/chunks/app.js")).toBe(true);
  });

  it("hides source maps and refuses implementation searches", () => {
    expect(isHarvestableClientSourcePath("/chronicle-orbit-rig.ts")).toBe(true);
    expect(isHarvestableClientSourcePath("/_next/static/chunks/app.js.map")).toBe(true);
    expect(isHarvestableClientSourcePath("/ii1-sw.js")).toBe(false);
    expect(isImplementationProbeQuery("chronicle-orbit-rig.ts")).toBe(true);
    expect(isImplementationProbeQuery("/api/projects/vault/ooo/mesh/abc")).toBe(true);
    expect(isImplementationProbeQuery("bridge")).toBe(false);
    expect(isImplementationProbeQuery("")).toBe(false);
  });

  it("treats non-production hosts as noindex", () => {
    expect(isNonProductionIndexHost("esixvv.com")).toBe(false);
    expect(isNonProductionIndexHost("www.esixvv.com")).toBe(false);
    expect(isNonProductionIndexHost("tryesi.com")).toBe(false);
    expect(isNonProductionIndexHost("www.tryesi.com")).toBe(false);
    expect(isNonProductionIndexHost("ii.tryesi.com")).toBe(false);
    expect(isNonProductionIndexHost("esi-test.vercel.app")).toBe(true);
    expect(isNonProductionIndexHost("p4x2q8.tryesi.com")).toBe(true);
  });
});
