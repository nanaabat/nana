import { describe, expect, it } from "vitest";
import { resolveEsiHomeHref } from "@/lib/brand/esi-home-href";

describe("resolveEsiHomeHref", () => {
  it("keeps marketing and public shells on /", () => {
    expect(resolveEsiHomeHref("/careers", true)).toBe("/");
    expect(resolveEsiHomeHref("/product/echo", true)).toBe("/");
    expect(resolveEsiHomeHref("/docs/api/overview", false)).toBe("/");
    expect(resolveEsiHomeHref("/about", true)).toBe("/");
  });

  it("uses workspace home on app routes when signed in", () => {
    expect(resolveEsiHomeHref("/workspace", true)).toBe("/workspace");
    expect(resolveEsiHomeHref("/projects", true)).toBe("/workspace");
  });

  it("falls back to / on app routes when signed out", () => {
    expect(resolveEsiHomeHref("/workspace", false)).toBe("/");
  });

  it("honors explicit marketing surface", () => {
    expect(resolveEsiHomeHref("/workspace", true, "marketing")).toBe("/");
  });

  it("honors explicit app surface", () => {
    expect(resolveEsiHomeHref("/careers", true, "app")).toBe("/workspace");
  });
});
