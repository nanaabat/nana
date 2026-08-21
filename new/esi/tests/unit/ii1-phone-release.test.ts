import { describe, expect, it } from "vitest";
import { ii1PhoneAssetName, ii1PhoneReleaseTag } from "@/lib/phone/release";

describe("II.I Phone release assets", () => {
  it("names Android APK and iPhone IPA", () => {
    expect(ii1PhoneReleaseTag()).toBe("ii1-phone-test");
    expect(ii1PhoneAssetName("android")).toBe("II.I-Phone.apk");
    expect(ii1PhoneAssetName("ios")).toBe("II.I-Phone.ipa");
  });
});
