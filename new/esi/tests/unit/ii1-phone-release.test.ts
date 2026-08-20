import { describe, expect, it } from "vitest";
import { ii1PhoneAssetName, ii1PhoneGithubRepo, ii1PhoneReleaseTag } from "@/lib/phone/release";

describe("II.I Phone Android release", () => {
  it("defaults to the sideload APK channel", () => {
    expect(ii1PhoneReleaseTag()).toBe("ii1-phone-test");
    expect(ii1PhoneAssetName()).toBe("II.I-Phone.apk");
    expect(ii1PhoneGithubRepo()).toMatch(/nanaabat\/nana|nana/);
  });
});
