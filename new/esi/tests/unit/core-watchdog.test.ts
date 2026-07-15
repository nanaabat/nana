import { describe, expect, it } from "vitest";
import { tierFromCoreEndpoint } from "@/lib/ooo/core-watchdog";
import { OOO_MAIN_CORE_URL, OOO_TEST_CORE_URL } from "@/lib/config/ooo-hosts";

describe("tierFromCoreEndpoint", () => {
  it("maps primary Render hosts", () => {
    expect(tierFromCoreEndpoint(OOO_MAIN_CORE_URL)).toBe("main");
    expect(tierFromCoreEndpoint(OOO_TEST_CORE_URL)).toBe("test");
    expect(tierFromCoreEndpoint(`${OOO_MAIN_CORE_URL}/`)).toBe("main");
  });

  it("rejects unknown hosts", () => {
    expect(tierFromCoreEndpoint("http://127.0.0.1:8080")).toBeNull();
    expect(tierFromCoreEndpoint(null)).toBeNull();
  });
});
