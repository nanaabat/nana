import { describe, expect, it } from "vitest";
import { isValidProfileHandle } from "@/lib/db/profiles";
import {
  ESI_DOUD_IT_HREF,
  ESI_II1_WEB_URL,
  ESI_MAIN_WEB_URL,
  ESI_VAULT_WEB_URL,
  doudExperienceRedirectUrl,
  marketingApexRedirectUrl,
  marketingSiteMark,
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

  it("locks the site mark to the host and leaves ii, vault, and legacy alone", () => {
    expect(marketingSiteMark("wedoudin.com")).toBe("doud");
    expect(marketingSiteMark("www.wedoudin.com")).toBe("doud");
    expect(marketingSiteMark("esixvv.com")).toBe("esi");
    expect(marketingSiteMark("www.esixvv.com")).toBe("esi");
    expect(marketingSiteMark("tryesi.com")).toBeNull();
    expect(marketingSiteMark("ii.tryesi.com")).toBeNull();
    expect(marketingSiteMark("vault.tryesi.com")).toBeNull();
    expect(marketingSiteMark("legacy.tryesi.com")).toBeNull();
    expect(marketingSiteMark("nanaabaturkson.com")).toBeNull();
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

  it("sends Doud pages on esixvv.com to wedoudin.com and leaves ESI home", () => {
    expect(doudExperienceRedirectUrl(new URL("https://esixvv.com/yc/doud"))?.toString()).toBe(
      "https://wedoudin.com/yc/doud",
    );
    expect(doudExperienceRedirectUrl(new URL("https://esixvv.com/waitlist?ref=1"))?.hostname).toBe(
      "wedoudin.com",
    );
    expect(doudExperienceRedirectUrl(new URL("https://esixvv.com/sneak-peek"))?.href).toBe(
      "https://wedoudin.com/sneak-peek",
    );
    expect(doudExperienceRedirectUrl(new URL("https://esixvv.com/doudt-click"))?.hostname).toBe(
      "wedoudin.com",
    );
    expect(doudExperienceRedirectUrl(new URL("https://esixvv.com/meet-doud"))?.hostname).toBe(
      "wedoudin.com",
    );
    expect(doudExperienceRedirectUrl(new URL("https://esixvv.com/joindoudcampus"))?.hostname).toBe(
      "wedoudin.com",
    );
    expect(doudExperienceRedirectUrl(new URL("https://esixvv.com/"))).toBeNull();
    expect(doudExperienceRedirectUrl(new URL("https://esixvv.com/ooo"))).toBeNull();
    expect(doudExperienceRedirectUrl(new URL("https://tryesi.com/waitlist"))).toBeNull();
    expect(doudExperienceRedirectUrl(new URL("https://wedoudin.com/"))).toBeNull();
    expect(doudExperienceRedirectUrl(new URL("https://legacy.tryesi.com/"))).toBeNull();
  });

  it("lands tryesi.com/yc/doud on wedoudin.com/yc/doud and keeps the query", () => {
    for (const start of ["https://tryesi.com/yc/doud?ref=yc", "https://www.tryesi.com/yc/doud?ref=yc"]) {
      const apex = marketingApexRedirectUrl(new URL(start));
      expect(apex?.toString()).toBe("https://esixvv.com/yc/doud?ref=yc");
      expect(doudExperienceRedirectUrl(apex!)?.toString()).toBe("https://wedoudin.com/yc/doud?ref=yc");
    }
    expect(doudExperienceRedirectUrl(new URL("https://esixvv.com/yc/doud?ref=yc"))?.toString()).toBe(
      "https://wedoudin.com/yc/doud?ref=yc",
    );
    expect(doudExperienceRedirectUrl(new URL("https://www.esixvv.com/yc/doud?ref=yc"))?.toString()).toBe(
      "https://wedoudin.com/yc/doud?ref=yc",
    );
    expect(doudExperienceRedirectUrl(new URL("https://esixvv.com/"))).toBeNull();
    expect(doudExperienceRedirectUrl(new URL("https://esixvv.com/ooo"))).toBeNull();
    expect(doudExperienceRedirectUrl(new URL("https://legacy.tryesi.com/yc/doud"))).toBeNull();
    expect(marketingApexRedirectUrl(new URL("https://legacy.tryesi.com/yc/doud"))).toBeNull();
    expect(marketingApexRedirectUrl(new URL("https://vault.tryesi.com/yc/doud"))).toBeNull();
    expect(marketingApexRedirectUrl(new URL("https://ii.tryesi.com/yc/doud"))).toBeNull();
  });

  it("points the ESI Doud it control at https://wedoudin.com", () => {
    expect(ESI_DOUD_IT_HREF).toBe("https://wedoudin.com");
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
