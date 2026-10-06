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
    expect(payload.voice_version).toBe("1.8.69");
    expect(payload.version).toBe("1.8.69");
    expect(payload.plugin_marker_version).toBe("1.8.69");
  });

  it("labels host scopes for UI", () => {
    expect(oooSetupHostsLabel("all")).toBe("all CAD apps");
    expect(oooSetupHostsLabel("rhino")).toBe("Rhino");
  });

  it("embeds hosts scope in the install script", () => {
    const all = buildOooInstallScript("https://tryesi.com", "tok", ["echo"], "all");
    expect(all).toContain("$HostsScope = 'all'");
    expect(all).toContain("Install-OooRhinoIfDetected");
    expect(all).toContain("Install-EchoForRhino");
    expect(all).toContain("Get-EchoRhinoInstallDir");
    expect(all).toContain("McNeel");
    expect(all).toContain('\\dood (');
    expect(all).toContain('\\ooo echo (');
    expect(all).toContain("Install failed. Quit Rhino fully");
    expect(all).not.toMatch(
      /Contains\("ooo echo"\) -and \$norm\.EndsWith/,
    );
    expect(all).toContain("Install-OooRevitIfDetected");
    expect(all).toContain("Doud v");
    expect(all).toContain("Dood v");
    expect(all).toContain("dood-setup.json");
    expect(all).toContain("RhinoPluginMarkerVersion");
    expect(all).not.toContain("Esi\\\\Echo");
    expect(all).not.toContain("OOO_MVP1B=1");
    expect(all).not.toContain("Parking permit");
    expect(all).toContain("Open Rhino and Connect (dc)");

    const revit = buildOooInstallScript("https://tryesi.com", "tok", ["mist"], "revit");
    expect(revit).toContain("$HostsScope = 'revit'");
  });

  it("stamps hey-dood voice on the unified buddy=voice download", () => {
    const quiet = buildOooInstallScript("https://tryesi.com", "tok", ["echo"], "all");
    expect(quiet).toContain('"buddy":"quiet"');
    expect(quiet).not.toContain("Doud voice on");
    const voice = buildOooInstallScript(
      "https://tryesi.com",
      "tok",
      ["echo"],
      "all",
      null,
      "voice",
    );
    expect(voice).toContain('"buddy":"voice"');
    expect(voice).toContain("Doud voice on");
    expect(quiet).toContain("$EchoSetupVersion = '1.8.69'");
    expect(quiet).toContain("$RhinoPluginMarkerVersion = '1.8.69'");
    expect(quiet).toContain("$RhinoPluginChannel = 'quiet'");
    expect(voice).toContain("$EchoSetupVersion = '1.8.69'");
    expect(voice).toContain("$RhinoPluginMarkerVersion = '1.8.69'");
    expect(oooSetupFilename("all", "voice")).toMatch(/-all-doud\.cmd$/);
    expect(oooSetupDownloadUrl("all", "voice")).toContain("buddy=voice");
  });

  it("names downloads Doud-v{version}-*.cmd", () => {
    expect(oooSetupFilename("all")).toMatch(/^DoudSetup-v.+-all\.cmd$/);
    expect(oooSetupFilename("rhino")).toMatch(/^DoudSetup-v.+-rhino\.cmd$/);
  });
});

describe("product CAD setup routes", () => {
  it("every model page installs Dood via /api/ooo/setup", () => {
    for (const product of ["ooo", "echo", "mist", "orwd", "inum"] as const) {
      const route = PRODUCT_CAD_SETUP[product];
      expect(route.label).toBe("Doud");
      const allUrl = route.downloadUrl("all");
      const rhinoUrl = route.downloadUrl("rhino");
      expect(allUrl).toContain("/api/ooo/setup");
      expect(allUrl).not.toContain("/api/echo/");
      expect(rhinoUrl).toContain("hosts=rhino");
      expect(route.downloadUrl("revit")).toContain("hosts=revit");
      expect(productSupportsHost(product, "rhino")).toBe(true);
      expect(productSupportsHost(product, "revit")).toBe(true);
    }
  });
});
