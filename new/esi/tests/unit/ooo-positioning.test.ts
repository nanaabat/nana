import { describe, expect, it } from "vitest";
import { buildOOOEngineManifest } from "@/lib/ooo/engine-manifest";
import { ESI_FEATURES_ON_OOO, OOO_ENGINE } from "@/lib/ooo/positioning";
import { OOO_CORE_TERMS, OOO_VOCABULARY } from "@/lib/ooo/vocabulary";

describe("OOO structure", () => {
  it("defines memory infrastructure engine", () => {
    expect(OOO_ENGINE.tagline).toBe("The memory infrastructure");
    expect(OOO_ENGINE.domain).toMatch(/Vault/);
  });

  it("maps vault and sheet vocabulary", () => {
    const vault = OOO_VOCABULARY.find((r) => r.reference === "Repository");
    expect(vault?.ooo).toBe("Vault");
    const sheet = OOO_VOCABULARY.find((r) => r.reference === "Working file");
    expect(sheet?.ooo).toBe("Sheet");
    const land = OOO_VOCABULARY.find((r) => r.reference === "Checkout");
    expect(land?.ooo).toBe("Land / Jump");
  });

  it("lists core OOO terms", () => {
    expect(OOO_CORE_TERMS).toContain("Chronicle");
    expect(OOO_CORE_TERMS).toContain("Vault");
    expect(OOO_CORE_TERMS).toContain("Sheet");
  });

  it("maps Esi features to OOO modules", () => {
    expect(ESI_FEATURES_ON_OOO.length).toBeGreaterThan(0);
    expect(ESI_FEATURES_ON_OOO.some((r) => r.moduleId === "OOO-COMMIT-1")).toBe(true);
  });

  it("exposes positioning and vocabulary in engine manifest", () => {
    const manifest = buildOOOEngineManifest();
    expect(manifest.positioning.engine.name).toBe("OOO");
    expect(manifest.vocabulary.core_terms.length).toBeGreaterThan(0);
    expect(manifest.vocabulary.terms.length).toBe(OOO_VOCABULARY.length);
    expect(manifest.positioning.vault_core_model.schema).toBe("vault_core_model_v1");
  });
});
