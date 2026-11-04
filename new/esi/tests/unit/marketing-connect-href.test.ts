import { describe, expect, it } from "vitest";
import {
  DOUD_II1_CONNECT_PROFILE_PATH,
  doudVaultConnectProfileHref,
  marketingConnectProfileHref,
} from "@/lib/nav/marketing-connect-href";

describe("marketing connect profile hrefs", () => {
  it("Douding signed-in opens /u/doud on the marketing host", () => {
    expect(marketingConnectProfileHref("douding", true)).toBe(DOUD_II1_CONNECT_PROFILE_PATH);
  });

  it("Douding guest routes through login with next back to the profile", () => {
    expect(marketingConnectProfileHref("douding", false)).toBe("/login?next=%2Fu%2Fdoud");
  });

  it("Douds signed-in opens vault.tryesi.com/u/doud", () => {
    expect(marketingConnectProfileHref("douds", true)).toBe(doudVaultConnectProfileHref());
    expect(doudVaultConnectProfileHref()).toBe("https://vault.tryesi.com/u/doud");
  });

  it("Douds guest routes through vault login with next back to the profile", () => {
    expect(marketingConnectProfileHref("douds", false)).toBe(
      "https://vault.tryesi.com/login?next=%2Fu%2Fdoud",
    );
  });
});
