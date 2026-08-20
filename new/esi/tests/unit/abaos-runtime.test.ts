import { describe, expect, it } from "vitest";
import {
  ABA_OS,
  II1_PRODUCT,
  abaOsHostFromUserAgent,
  isAbaOsStandaloneDisplay,
} from "@/lib/abaos/runtime";

describe("abaos runtime", () => {
  it("names Aba OS and II.I Phone", () => {
    expect(ABA_OS.name).toBe("Aba OS");
    expect(II1_PRODUCT.phone.label).toBe("II.I Phone");
  });

  it("detects host from user agent", () => {
    expect(abaOsHostFromUserAgent("iPhone")).toBe("ios");
    expect(abaOsHostFromUserAgent("Mozilla/5.0 (Linux; Android 14)")).toBe("android");
    expect(abaOsHostFromUserAgent("Mozilla/5.0")).toBe("other");
  });

  it("treats standalone display as installed", () => {
    expect(
      isAbaOsStandaloneDisplay({ displayModeStandalone: true, iosNavigatorStandalone: false }),
    ).toBe(true);
    expect(
      isAbaOsStandaloneDisplay({ displayModeStandalone: false, iosNavigatorStandalone: true }),
    ).toBe(true);
    expect(
      isAbaOsStandaloneDisplay({ displayModeStandalone: false, iosNavigatorStandalone: false }),
    ).toBe(false);
  });
});
