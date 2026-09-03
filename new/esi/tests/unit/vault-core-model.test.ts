import { describe, expect, it } from "vitest";
import {
  LINE_VS_THREAD,
  OOO_HOST_MODELS,
  SEAL_IMMUTABILITY,
  SOCIAL_SURFACES,
  TEROS_VAULT_PROCESS,
  VAULT_INVARIANTS,
  VAULT_OBJECTS,
  VAULT_STACK,
  buildVaultCoreModelPayload,
} from "@/lib/vault/core-model";
import { sealEngineForSheetKind } from "@/lib/teros/vocabulary";
import { OOO_VOCABULARY } from "@/lib/ooo/vocabulary";
import { buildOOOPositioningPayload } from "@/lib/ooo/positioning";

describe("vault core model", () => {
  it("defines OOO → GOS → Git → TEROS → ESI stack", () => {
    expect(VAULT_STACK.map((l) => l.id)).toEqual(["ooo", "gos", "git", "teros", "esi"]);
    const teros = VAULT_STACK.find((l) => l.id === "teros");
    expect(teros?.aliases).toContain("TV");
    const git = VAULT_STACK.find((l) => l.id === "git");
    expect(git?.role).toMatch(/not ours|Existing|already exists/i);
    const gos = VAULT_STACK.find((l) => l.id === "gos");
    expect(gos?.role).toMatch(/Borrows OOO|shaped like git/i);
  });

  it("lists Core host models and social surfaces separately", () => {
    expect(OOO_HOST_MODELS.map((m) => m.id)).toEqual([
      "echo",
      "orwd",
      "mist",
      "inum",
      "trace",
    ]);
    expect(SOCIAL_SURFACES.map((s) => s.id)).toEqual(["ii1", "line"]);
  });

  it("separates Seal from Moment in OOO vocabulary", () => {
    const moment = OOO_VOCABULARY.find((r) => r.ooo === "Moment");
    const seal = OOO_VOCABULARY.find((r) => r.ooo === "Seal");
    expect(moment?.esi).toBe("History row");
    expect(seal?.esi).toBe("Seal");
    expect(seal?.notes).toBe(SEAL_IMMUTABILITY.definition);
  });

  it("keeps Line and Vault Thread in separate namespaces", () => {
    expect(LINE_VS_THREAD.renames.thread_line).toBe("crit_line");
    expect(LINE_VS_THREAD.thread.family).toMatch(/Vault/);
    expect(LINE_VS_THREAD.line.kinds).toContain("crit_line");
    expect(LINE_VS_THREAD.line.family).toMatch(/Social/i);
  });

  it("defines Seal immutability and TEROS process", () => {
    expect(VAULT_OBJECTS.seal.definition).toMatch(/immutable/i);
    expect(TEROS_VAULT_PROCESS.steps).toContain("fold");
    expect(TEROS_VAULT_PROCESS.changesCurrentOnFoldOnly).toBe(true);
  });

  it("maps sheet kinds to GOS or Git seal engines", () => {
    expect(sealEngineForSheetKind("cad")).toBe("GOS");
    expect(sealEngineForSheetKind("code")).toBe("Git");
  });

  it("exposes payload for engine manifest", () => {
    const payload = buildVaultCoreModelPayload();
    expect(payload.schema).toBe("vault_core_model_v1");
    expect(payload.invariants.length).toBe(VAULT_INVARIANTS.length);
    expect(payload.ooo_host_models).toHaveLength(5);
    expect(payload.social_surfaces).toHaveLength(2);
    const positioning = buildOOOPositioningPayload();
    expect(positioning.vault_core_model.schema).toBe("vault_core_model_v1");
    expect(positioning.teros.engine.name).toBe("TEROS");
    expect(positioning.teros.engine.bases?.git).toMatch(/Existing/i);
  });
});
