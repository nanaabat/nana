import { afterEach, describe, expect, it, vi } from "vitest";
import {
  lineDeepLinkSearchKeys,
  lineProfileHref,
  mainProfileHref,
  parseLineProfileHandle,
  pushLineProfile,
} from "@/lib/ii1/line-profile";
import { segmentMessageBody } from "@/lib/chat/mentions";

describe("line-profile", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("builds Yours Line profile URLs (not II.I /u)", () => {
    expect(lineProfileHref("aba")).toBe("/explore/line?surface=yours&handle=aba");
    expect(lineProfileHref("@aba")).toBe("/explore/line?surface=yours&handle=aba");
    expect(lineProfileHref("")).toBe("/explore/line?surface=yours");
  });

  it("uses phone shell hrefs when already on /explore so handle is not stripped", () => {
    vi.stubGlobal("window", {
      location: {
        pathname: "/explore",
        href: "https://example.com/explore?tab=line",
        origin: "https://example.com",
      },
    });
    expect(lineProfileHref("aba")).toBe(
      "/explore?surface=yours&handle=aba&tab=line",
    );
  });

  it("builds main ladder profile URLs", () => {
    expect(mainProfileHref("aba")).toBe("/u/aba");
    expect(mainProfileHref("@aba")).toBe("/u/aba");
    expect(mainProfileHref("")).toBe("/explore/profile");
  });

  it("keeps Line and Main rooms on distinct roots", () => {
    const line = lineProfileHref("maya");
    const main = mainProfileHref("maya");
    expect(line.startsWith("/explore")).toBe(true);
    expect(line.includes("surface=yours")).toBe(true);
    expect(line.includes("/u/")).toBe(false);
    expect(main).toBe("/u/maya");
    expect(main.includes("surface=yours")).toBe(false);
  });

  it("parses handle query values", () => {
    expect(parseLineProfileHandle("@aba")).toBe("aba");
    expect(parseLineProfileHandle("  ")).toBe(null);
  });

  it("lists deep-link keys the phone shell must preserve", () => {
    expect(lineDeepLinkSearchKeys()).toEqual(
      expect.arrayContaining(["surface", "handle", "line", "peer", "vault", "chain"]),
    );
  });

  it("pushLineProfile stays on shell and dispatches popstate", () => {
    const pushState = vi.fn();
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", {
      location: {
        pathname: "/explore",
        href: "https://example.com/explore?tab=line",
        origin: "https://example.com",
        search: "?tab=line",
        hash: "",
      },
      history: { pushState },
      dispatchEvent,
    });
    pushLineProfile("maya");
    expect(pushState).toHaveBeenCalledWith(
      {},
      "",
      "/explore?surface=yours&handle=maya&tab=line",
    );
    expect(dispatchEvent).toHaveBeenCalled();
  });

  it("pushLineProfile on desktop Line path keeps /explore/line", () => {
    const pushState = vi.fn();
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", {
      location: {
        pathname: "/explore/line",
        href: "https://example.com/explore/line",
        origin: "https://example.com",
        search: "",
        hash: "",
      },
      history: { pushState },
      dispatchEvent,
    });
    pushLineProfile("aba");
    expect(pushState).toHaveBeenCalledWith(
      {},
      "",
      "/explore/line?surface=yours&handle=aba",
    );
  });
});

describe("line body mention segments (Line room)", () => {
  it("segments @handles for Line profile navigation", () => {
    const segs = segmentMessageBody("hey @Maya check this @aba");
    expect(segs).toEqual([
      { type: "text", value: "hey " },
      { type: "mention", value: "@Maya", handle: "Maya" },
      { type: "text", value: " check this " },
      { type: "mention", value: "@aba", handle: "aba" },
    ]);
  });
});
