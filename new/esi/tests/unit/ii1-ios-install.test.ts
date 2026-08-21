import { describe, expect, it } from "vitest";
import {
  ii1AltStoreInstallUrl,
  ii1IosHomeScreenSteps,
  ii1IosIpaDownloadUrl,
} from "@/lib/phone/ios-install";

describe("II.I iPhone on-device install", () => {
  it("builds AltStore install deep link from IPA URL", () => {
    const url = ii1AltStoreInstallUrl("https://m7k9n2.tryesi.com/api/phone/download/ios");
    expect(url.startsWith("altstore://install?url=")).toBe(true);
    expect(url).toContain(encodeURIComponent("https://m7k9n2.tryesi.com/api/phone/download/ios"));
  });

  it("names the IPA download path", () => {
    expect(ii1IosIpaDownloadUrl("https://m7k9n2.tryesi.com/")).toBe(
      "https://m7k9n2.tryesi.com/api/phone/download/ios",
    );
  });

  it("lists Home Screen steps for Safari", () => {
    expect(ii1IosHomeScreenSteps().length).toBeGreaterThanOrEqual(3);
  });
});
