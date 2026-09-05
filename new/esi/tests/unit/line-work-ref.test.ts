import { describe, expect, it } from "vitest";
import {
  buildShipLineAboutHref,
  formatLineAboutBody,
  parseLineWorkRef,
  readShipLineSeedFromSearch,
  vaultProjectIdFromLineBody,
  workRefLabel,
} from "@/lib/ii1/line-work-ref";
import { II1_LINE_MAX_CHARS } from "@/lib/ii1/shipped-lines";

describe("line work refs (Time Machine thin hook)", () => {
  it("parses Chronicle project paths from the last line", () => {
    const ref = parseLineWorkRef(
      "Too heavy on the left\n/projects/abc123?tab=chronicle#state-s1",
    );
    expect(ref).toEqual({
      kind: "chronicle",
      path: "/projects/abc123?tab=chronicle#state-s1",
      id: "abc123",
      caption: "Too heavy on the left",
    });
  });

  it("parses vault and moment post paths", () => {
    expect(parseLineWorkRef("look\n/u/ada/vaults/v9")?.kind).toBe("vault");
    expect(parseLineWorkRef("Nails\n/u/turkson/my-vault")?.kind).toBe("vault");
    expect(parseLineWorkRef("https://tryesi.com/m/post-1")?.kind).toBe("moment_post");
  });

  it("formats about body within char budget", () => {
    const body = formatLineAboutBody({
      text: "x".repeat(300),
      workPath: "/projects/p1?tab=chronicle",
    });
    expect(body.length).toBeLessThanOrEqual(II1_LINE_MAX_CHARS);
    expect(body.endsWith("/projects/p1?tab=chronicle")).toBe(true);
  });

  it("builds drop deep link with seed", () => {
    const href = buildShipLineAboutHref({
      projectId: "proj-1",
      projectTitle: "Vault A",
      momentLabel: "Seal 3",
      stateId: "st-9",
    });
    expect(href.startsWith("/explore/line?")).toBe(true);
    const q = new URL(href, "https://example.com").searchParams;
    expect(q.get("surface")).toBe("yours");
    expect(q.get("drop")).toBe("1");
    expect(q.get("seed") || "").toContain("/projects/proj-1");
    expect(q.get("seed") || "").toContain("About Seal 3");
  });

  it("parses forked Line app paths without treating them as caption", () => {
    const ref = parseLineWorkRef(
      "Forked from @builder\n/explore/line/l/3c0c3556-79b3-4bcc-bb06-4f4461db051c",
    );
    expect(ref?.kind).toBe("line_fork");
    expect(ref?.id).toBe("3c0c3556-79b3-4bcc-bb06-4f4461db051c");
    expect(ref?.caption).toBe("Forked from @builder");
    expect(workRefLabel("line_fork")).toBe("Forked Line");
  });

  it("reads drop seed from search", () => {
    expect(readShipLineSeedFromSearch("drop=1&seed=hello%0A%2Fp")).toEqual({
      openShip: true,
      seed: "hello\n/p",
    });
    expect(workRefLabel("chronicle")).toBe("Chronicle");
  });

  it("reads vault project id from a Seal Line work path", () => {
    expect(
      vaultProjectIdFromLineBody("Maya sealed massing.3dm\n/projects/abc-123?tab=people&line=vault"),
    ).toBe("abc-123");
    expect(vaultProjectIdFromLineBody("no path here")).toBeNull();
  });
});
