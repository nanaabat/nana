import { describe, expect, it } from "vitest";
import { isValidProfileHandle } from "@/lib/db/profiles";
import {
  ESI_II1_WEB_URL,
  ESI_MAIN_WEB_URL,
  ESI_VAULT_WEB_URL,
  marketingApexRedirectUrl,
  resolveMarketingAppOrigin,
} from "@/lib/config/public-hosts";
import {
  isReservedBrandHandle,
  reservedBrandOtherSurfaceHref,
  reservedBrandProfile,
} from "@/lib/profile/reserved-brand-profiles";

describe("esixvv marketing host", () => {
  it("308s tryesi.com and www to the esixvv apex and keeps the path", () => {
    const apex = marketingApexRedirectUrl(new URL("https://tryesi.com/echo?x=1"));
    expect(apex?.toString()).toBe("https://esixvv.com/echo?x=1");
    const www = marketingApexRedirectUrl(new URL("http://www.tryesi.com/careers"));
    expect(www?.protocol).toBe("https:");
    expect(www?.hostname).toBe("esixvv.com");
    expect(www?.pathname).toBe("/careers");
    expect(marketingApexRedirectUrl(new URL("https://www.esixvv.com/pricing"))?.hostname).toBe(
      "esixvv.com",
    );
  });

  it("does not move vault, ii, or legacy", () => {
    expect(marketingApexRedirectUrl(new URL("https://vault.tryesi.com/u/esi"))).toBeNull();
    expect(marketingApexRedirectUrl(new URL("https://ii.tryesi.com/u/aba"))).toBeNull();
    expect(marketingApexRedirectUrl(new URL("https://legacy.tryesi.com/"))).toBeNull();
    expect(marketingApexRedirectUrl(new URL("https://p4x2q8.tryesi.com/"))).toBeNull();
    expect(
      marketingApexRedirectUrl(new URL("https://tryesi.com/api/billing/webhooks/stripe")),
    ).toBeNull();
    expect(ESI_MAIN_WEB_URL).toBe("https://esixvv.com");
  });

  it("keeps preview origins and rewrites a stale marketing app URL", () => {
    expect(resolveMarketingAppOrigin("https://p4x2q8.tryesi.com")).toBe(
      "https://p4x2q8.tryesi.com",
    );
    expect(resolveMarketingAppOrigin("https://tryesi.com")).toBe("https://esixvv.com");
    expect(resolveMarketingAppOrigin("")).toBe("https://esixvv.com");
  });
});

describe("reserved esi and aba profiles", () => {
  it("blocks signup from taking esi or aba", () => {
    expect(isReservedBrandHandle("esi")).toBe(true);
    expect(isReservedBrandHandle("@ABA")).toBe(true);
    expect(isReservedBrandHandle("doud")).toBe(false);
    expect(isValidProfileHandle("esi")).toBe(false);
    expect(isValidProfileHandle("aba")).toBe(false);
    expect(isValidProfileHandle("ada")).toBe(true);
  });

  it("is a brand profile on both hosts, without a customer id", () => {
    expect(reservedBrandProfile("esi")).toEqual({ handle: "esi", displayName: "Esi" });
    expect(reservedBrandProfile("aba")).toEqual({ handle: "aba", displayName: "Aba" });
    expect(reservedBrandProfile("esi")).not.toHaveProperty("userId");
    expect(reservedBrandOtherSurfaceHref("esi", "ii1").href).toBe(`${ESI_VAULT_WEB_URL}/u/esi`);
    expect(reservedBrandOtherSurfaceHref("aba", "vault").href).toBe(`${ESI_II1_WEB_URL}/u/aba`);
  });
});
