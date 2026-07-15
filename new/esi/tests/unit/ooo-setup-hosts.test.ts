import { describe, expect, it } from "vitest";
import {
  isOooSetupHostsScope,
  parseOooSetupHosts,
  oooSetupHostsLabel,
} from "@/lib/ooo/setup-hosts";
import {
  oooSetupDownloadUrl,
  oooSetupFilename,
  oooSetupVersionPayload,
} from "@/lib/ooo/ooo-setup-model";
import { buildOooInstallScript } from "@/lib/ooo/ooo-install-script";
import {
  PRODUCT_CAD_SETUP,
  productSupportsHost,
} from "@/lib/ooo/product-cad-setup";

describe("parseOooSetupHosts", () => {
  it("defaults to all", () => {
    expect(parseOooSetupHosts(null)).toBe("all");
    expect(parseOooSetupHosts("")).toBe("all");
    expect(parseOooSetupHosts("unknown")).toBe("all");
  });

  it("accepts live host scopes", () => {
    expect(parseOooSetupHosts("all")).toBe("all");
    expect(parseOooSetupHosts("rhino")).toBe("rhino");
    expect(parseOooSetupHosts("Revit")).toBe("revit");
    expect(parseOooSetupHosts("illustrator")).toBe("illustrator");
  });

  it("never coerces unknown to rhino", () => {
    expect(parseOooSetupHosts("rhino8")).toBe("all");
    expect(isOooSetupHostsScope("rhino")).toBe(true);
    expect(isOooSetupHostsScope("photoshop")).toBe(false);
  });
});

describe("ooo setup filenames and urls", () => {
  it("builds per-host filenames without rhino version suffixes", () => {
    expect(oooSetupFilename("all")).toMatch(/-all\.cmd$/);
    expect(oooSetupFilename("rhino")).toMatch(/-rhino\.cmd$/);
    expect(oooSetupFilename("revit")).toMatch(/-revit\.cmd$/);
    expect(oooSetupFilename("illustrator")).toMatch(/-illustrator\.cmd$/);
  });

  it("exposes hosts=all and hosts=<cad> download urls", () => {
    expect(oooSetupDownloadUrl("all")).toBe("/api/ooo/setup?download=auto&hosts=all");
    expect(oooSetupDownloadUrl("rhino")).toBe(
      "/api/ooo/setup?download=auto&hosts=rhino",
    );
    const payload = oooSetupVersionPayload(["echo", "mist"]);
    expect(payload.download_urls.all).toContain("hosts=all");
    expect(payload.download_urls.rhino).toContain("hosts=rhino");
    expect(payload.download_urls.revit).toContain("hosts=revit");
    expect(payload.enable_products).toEqual(["echo", "mist"]);
  });

  it("labels host scopes for UI", () => {
    expect(oooSetupHostsLabel("all")).toBe("all CAD apps");
    expect(oooSetupHostsLabel("rhino")).toBe("Rhino");
  });

  it("embeds hosts scope in the install script", () => {
    const all = buildOooInstallScript("https://tryesi.com", "tok", ["echo"], "all");
    expect(all).toContain("$HostsScope = 'all'");
    expect(all).toContain("Install-OooRhinoIfDetected");
    expect(all).toContain("Install-OooRevitIfDetected");

    const revit = buildOooInstallScript("https://tryesi.com", "tok", ["mist"], "revit");
    expect(revit).toContain("$HostsScope = 'revit'");
    expect(revit).not.toMatch(/\$PreferredVersion/);
  });
});

describe("product CAD setup routes", () => {
  it("keeps non-Echo products off Echo setup APIs", () => {
    for (const product of ["ooo", "mist", "orwd", "inum"] as const) {
      const route = PRODUCT_CAD_SETUP[product];
      const allUrl = route.downloadUrl("all");
      const rhinoUrl = route.downloadUrl("rhino");
      if (allUrl) {
        expect(allUrl).not.toContain("/api/echo/");
        expect(allUrl).not.toMatch(/\/api\/rhino\/setup(\?|$)/);
      }
      if (rhinoUrl && product !== "ooo") {
        expect(rhinoUrl).not.toContain("/api/echo/");
        expect(rhinoUrl).not.toMatch(/\/api\/rhino\/setup(\?|$)/);
      }
      if (product === "ooo") {
        expect(allUrl).toContain("/api/ooo/setup");
        expect(allUrl).toContain("hosts=all");
        expect(rhinoUrl).toContain("hosts=rhino");
        expect(route.downloadUrl("revit")).toContain("hosts=revit");
        expect(route.downloadUrl("illustrator")).toContain("hosts=illustrator");
      }
    }
  });

  it("reports live host support honestly", () => {
    expect(productSupportsHost("ooo", "rhino")).toBe(true);
    expect(productSupportsHost("ooo", "revit")).toBe(true);
    expect(productSupportsHost("mist", "rhino")).toBe(true);
    expect(productSupportsHost("mist", "revit")).toBe(false);
    expect(productSupportsHost("inum", "rhino")).toBe(false);
    expect(PRODUCT_CAD_SETUP.inum.downloadUrl("all")).toBeNull();
    expect(PRODUCT_CAD_SETUP.mist.downloadUrl("revit")).toBeNull();
    expect(PRODUCT_CAD_SETUP.orwd.downloadUrl("illustrator")).toBeNull();
  });
});
