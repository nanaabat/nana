import { describe, expect, it } from "vitest";
import {
  ESI_II1_HOST,
  isIi1BrandPath,
  isIi1ProductHost,
} from "@/lib/config/public-hosts";
import { hostReleaseStage } from "@/lib/auth/release-stage";

describe("II.I brand URLs", () => {
  it("treats ii.tryesi.com as the product host", () => {
    expect(ESI_II1_HOST).toBe("ii.tryesi.com");
    expect(isIi1ProductHost("ii.tryesi.com")).toBe(true);
    expect(isIi1ProductHost("II.tryesi.com:443")).toBe(true);
    expect(isIi1ProductHost("tryesi.com")).toBe(false);
    expect(isIi1ProductHost("www.tryesi.com")).toBe(false);
  });

  it("recognizes brand paths as the II.I front door", () => {
    expect(isIi1BrandPath("/ii.i")).toBe(true);
    expect(isIi1BrandPath("/II.I")).toBe(true);
    expect(isIi1BrandPath("/ii")).toBe(true);
    expect(isIi1BrandPath("/III")).toBe(true);
    expect(isIi1BrandPath("/explore")).toBe(false);
    expect(isIi1BrandPath("/iii")).toBe(false);
  });

  it("counts the II.I host as production", () => {
    expect(hostReleaseStage("ii.tryesi.com")).toBe("production");
  });
});
