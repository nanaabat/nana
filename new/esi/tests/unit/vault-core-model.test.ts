import { describe, expect, it } from "vitest";
import {
  LINE_VS_THREAD,
  SEAL_IMMUTABILITY,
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
  it("defines OOO → GOS → Git → TEROS → ESI → Line stack", () => {
    expect(VAULT_STACK.map((l) => l.id)).toEqual(["ooo", "gos", "git", "teros", "esi", "line"]);
    const teros = VAULT_STACK.find((l) => l.id === "teros");
    expect(teros?.aliases).toContain("TV");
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
    const positioning = buildOOOPositioningPayload();
    expect(positioning.vault_core_model.schema).toBe("vault_core_model_v1");
    expect(positioning.teros.engine.name).toBe("TEROS");
  });
});
