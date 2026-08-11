import { describe, expect, it } from "vitest";
import {
  OOO_MAIN_CORE_URL,
  OOO_TEST_CORE_URL,
  isPrimaryOooCoreUrl,
  primaryOooCoreUrl,
} from "@/lib/config/ooo-hosts";

describe("ooo-hosts", () => {
  it("maps tiers to AWS primary URLs", () => {
    expect(primaryOooCoreUrl("test")).toBe(OOO_TEST_CORE_URL);
    expect(primaryOooCoreUrl("main")).toBe(OOO_MAIN_CORE_URL);
    expect(OOO_TEST_CORE_URL).toBe("https://ooo-esi-test.tryesi.com");
    expect(OOO_MAIN_CORE_URL).toBe("https://ooo-esi-main.tryesi.com");
  });

  it("recognizes primary hosts and rejects legacy Render/Fly defaults", () => {
    expect(isPrimaryOooCoreUrl(OOO_TEST_CORE_URL)).toBe(true);
    expect(isPrimaryOooCoreUrl(OOO_MAIN_CORE_URL)).toBe(true);
    expect(isPrimaryOooCoreUrl("https://ooo-esi-test.onrender.com")).toBe(false);
    expect(isPrimaryOooCoreUrl("https://ooo-esi-test.fly.dev")).toBe(false);
    expect(isPrimaryOooCoreUrl("")).toBe(false);
  });
});
