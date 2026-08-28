import { describe, expect, it } from "vitest";
import { lineChainPermalink, linePermalink } from "@/lib/ii1/line-share";
import { linePublicOrigin, lineUsesShortPermalinks } from "@/lib/ii1/line-domain";
import { formatLineForkRefBody } from "@/lib/ii1/line-work-ref";

describe("line share permalinks", () => {
  it("uses short path on line.tryesi.com", () => {
    const origin = "https://line.tryesi.com";
    expect(lineUsesShortPermalinks(origin)).toBe(true);
    expect(linePermalink("abc-123", origin)).toBe("https://line.tryesi.com/abc-123");
    expect(lineChainPermalink("root-1", origin)).toBe("https://line.tryesi.com/root-1?chain=1");
  });

  it("uses app path on localhost origin", () => {
    const origin = "http://localhost:3000";
    expect(lineUsesShortPermalinks(origin)).toBe(false);
    expect(linePermalink("abc-123", origin)).toBe("http://localhost:3000/explore/line/l/abc-123");
  });

  it("defaults public origin to line.tryesi.com", () => {
    expect(linePublicOrigin()).toMatch(/line\.tryesi\.com|localhost/);
  });

  it("builds fork ref body with trailing line path", () => {
    const body = formatLineForkRefBody({
      text: "Forked from @builder",
      lineId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      origin: "https://line.tryesi.com",
    });
    expect(body).toContain("Forked from @builder");
    expect(body).toContain("/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee");
  });
});
