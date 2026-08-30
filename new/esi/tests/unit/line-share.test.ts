import { describe, expect, it } from "vitest";
import { lineChainPermalink, linePermalink } from "@/lib/ii1/line-share";
import { linePublicOrigin, lineUsesShortPermalinks } from "@/lib/ii1/line-domain";
import { formatLineForkRefBody } from "@/lib/ii1/line-work-ref";
import { ESI_II1_WEB_URL, ESI_MAIN_WEB_URL } from "@/lib/config/public-hosts";
import { buildPostPermalink, publicWebShareOrigin } from "@/lib/social/share-links";

describe("line share permalinks", () => {
  it("uses short path when LINE domain env is a short-path host", () => {
    const origin = "https://line.tryesi.com";
    expect(lineUsesShortPermalinks(origin)).toBe(true);
    expect(linePermalink("abc-123", origin)).toBe("https://line.tryesi.com/abc-123");
    expect(lineChainPermalink("root-1", origin)).toBe("https://line.tryesi.com/root-1?chain=1");
  });

  it("uses app path on tryesi.com and localhost origins", () => {
    expect(lineUsesShortPermalinks(ESI_MAIN_WEB_URL)).toBe(false);
    expect(linePermalink("abc-123", ESI_MAIN_WEB_URL)).toBe(
      `${ESI_MAIN_WEB_URL}/explore/line/l/abc-123`,
    );
    expect(lineChainPermalink("root-1", ESI_MAIN_WEB_URL)).toBe(
      `${ESI_MAIN_WEB_URL}/explore/line?line=root-1&chain=1`,
    );

    const origin = "http://localhost:3000";
    expect(lineUsesShortPermalinks(origin)).toBe(false);
    expect(linePermalink("abc-123", origin)).toBe("http://localhost:3000/explore/line/l/abc-123");
  });

  it("uses app path on ii.tryesi.com, not bare short path", () => {
    expect(lineUsesShortPermalinks(ESI_II1_WEB_URL)).toBe(false);
    expect(linePermalink("abc-123", ESI_II1_WEB_URL)).toBe(
      `${ESI_II1_WEB_URL}/explore/line/l/abc-123`,
    );
    expect(linePermalink("abc-123", "https://ii.tryesi.com")).not.toMatch(
      /^https:\/\/ii\.tryesi\.com\/abc-123$/,
    );
  });

  it("maps preview hosts to crawlable tryesi.com permalinks", () => {
    expect(publicWebShareOrigin("https://m7k9n2.tryesi.com")).toBe(ESI_MAIN_WEB_URL);
    expect(publicWebShareOrigin("https://p4x2q8.tryesi.com")).toBe(ESI_MAIN_WEB_URL);
    expect(publicWebShareOrigin("https://esi-test.vercel.app")).toBe(ESI_MAIN_WEB_URL);
    expect(buildPostPermalink("https://m7k9n2.tryesi.com", "ada", "post-1")).toBe(
      `${ESI_MAIN_WEB_URL}/m/post-1`,
    );
  });

  it("defaults public origin to tryesi.com", () => {
    expect(linePublicOrigin()).toBe(ESI_MAIN_WEB_URL);
  });

  it("builds fork ref body with trailing line path", () => {
    const body = formatLineForkRefBody({
      text: "Forked from @builder",
      lineId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      origin: ESI_MAIN_WEB_URL,
    });
    expect(body).toContain("Forked from @builder");
    expect(body).toContain("/explore/line/l/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee");
  });
});
