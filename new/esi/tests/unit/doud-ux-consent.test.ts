import { describe, expect, it } from "vitest";
import { buildDoudUxConsentPsFragment } from "@/lib/echo/doud-ux-consent-stamp";
import { DOUD_AI_FIELDS, DOUD_AI_NEVER } from "@/lib/doud/ai-fields";
import {
  isConsentGatedEvent,
  parseDoudUxConsentSource,
  readUxConsent,
} from "@/lib/doud/ux-consent";

const ASCII_ONLY = /^[\x09\x0A\x0D\x20-\x7E]*$/;

describe("doud ux consent", () => {
  it("defaults to no and only yes is true", () => {
    expect(readUxConsent("")).toBe(false);
    expect(readUxConsent("{")).toBe(false);
    expect(readUxConsent('{"opted_in":false}')).toBe(false);
    expect(readUxConsent('{"opted_in":true}')).toBe(true);
    expect(parseDoudUxConsentSource("install_illustrator")).toBe("install_illustrator");
    expect(parseDoudUxConsentSource("doud_campus_terms")).toBe("doud_campus_terms");
    expect(parseDoudUxConsentSource("nope")).toBe("install_rhino");
  });

  it("gates extra Doud and Esi activity, not product events", () => {
    expect(isConsentGatedEvent("doud.wake")).toBe(true);
    expect(isConsentGatedEvent("doud.intro")).toBe(true);
    expect(isConsentGatedEvent("doud.mark_wrong")).toBe(true);
    expect(isConsentGatedEvent("esi.page")).toBe(true);
    expect(isConsentGatedEvent("echo.seal")).toBe(false);
    expect(isConsentGatedEvent("connect.succeeded")).toBe(false);
  });

  it("install prompt is ASCII and posts the choice", () => {
    const ps = buildDoudUxConsentPsFragment("install_rhino");
    expect(ps).toMatch(ASCII_ONLY);
    expect(ps).toContain("Collect experience data?");
    expect(ps).toContain("/api/doud/ux-consent");
    expect(ps).toContain("campus_terms");
    expect(ps).toContain("Covered by Doud Campus terms.");
    expect(ps).toContain("DOUD_UX_CONSENT");
  });

  it("lists AI fields without storing geometry", () => {
    expect(DOUD_AI_FIELDS.some((f) => f.id === "ux_opted_in")).toBe(true);
    expect(DOUD_AI_NEVER.join(" ").toLowerCase()).toContain("geometry");
  });
});
