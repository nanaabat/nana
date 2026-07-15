import { describe, expect, it } from "vitest";
import type { OOOEntitlementsPayload } from "@/lib/ooo/entitlements";
import {
  buildHostModelsForUser,
  pickDefaultHostModelId,
  resolveActiveHostModel,
} from "@/lib/ooo/host-models";
import {
  capabilitiesFromProducts,
  resolveEntitledProducts,
} from "@/lib/ooo/product-capabilities";
import {
  enumerateProductCombos,
  formatHostModelTitle,
  hostModelIdFromProducts,
  PRODUCT_MODEL_VERSIONS,
} from "@/lib/ooo/product-model-versions";

function ent(modules: OOOEntitlementsPayload["modules"]): OOOEntitlementsPayload {
  return { modules, bundle_hint: null, source: "default" };
}

const FULL = [
  "OOO-COMMIT-1",
  "OOO-MAP-1",
  "OOO-PTR-1",
  "OOO-MERGE-1",
  "OOO-ORWD-PATTERN-1",
  "OOO-FILE-1",
  "OOO-TRACE-1",
] as const;

describe("product model versions + host models", () => {
  it("enumerates 31 combos (5 solo + 10 pair + 10 trio + 5 quartet + 1 all)", () => {
    expect(enumerateProductCombos()).toHaveLength(31);
  });

  it("formats Echo 1.5 style marketing versions", () => {
    expect(PRODUCT_MODEL_VERSIONS.echo.major).toBe(1);
    expect(PRODUCT_MODEL_VERSIONS.echo.minor).toBe(5);
    expect(PRODUCT_MODEL_VERSIONS.trace.tag).toBe("Overlay");
    expect(formatHostModelTitle(["echo"])).toBe("Echo 1.5");
    expect(formatHostModelTitle(["echo", "orwd"])).toBe("Echo 1.5 + ORWD 0.1");
    expect(formatHostModelTitle(["echo", "trace"])).toBe("Echo 1.5 + Trace 0.1");
    expect(hostModelIdFromProducts(["orwd", "echo"])).toBe("echo_orwd");
    expect(hostModelIdFromProducts(["echo", "orwd", "mist", "inum"])).toBe(
      "echo_orwd_mist_inum",
    );
    expect(
      hostModelIdFromProducts(["echo", "orwd", "mist", "inum", "trace"]),
    ).toBe("all");
  });

  it("derives all five products from full modules", () => {
    const products = resolveEntitledProducts(ent([...FULL]));
    expect(products).toEqual(["echo", "orwd", "mist", "inum", "trace"]);
    expect(capabilitiesFromProducts(products).inum_multihost).toBe(true);
    expect(capabilitiesFromProducts(products).trace_overlay).toBe(true);
  });

  it("builds 31 host models when fully entitled", () => {
    const models = buildHostModelsForUser(ent([...FULL]));
    expect(models).toHaveLength(31);
    expect(models.every((m) => m.entitled)).toBe(true);
    expect(models.find((m) => m.id === "inum")?.label).toBe("Inum 0.1");
    expect(models.find((m) => m.id === "trace")?.label).toBe("Trace 0.1");
    expect(models.find((m) => m.id === "all")?.usage_limit?.monthly_suggest_calls).toBe(500);
    expect(models.find((m) => m.id === "echo_orwd_mist")?.size).toBe("Trio");
    expect(models.find((m) => m.id === "echo_orwd_mist_inum")?.size).toBe("Quartet");
  });

  it("echo-only locks combos that need other products", () => {
    const models = buildHostModelsForUser(ent(["OOO-COMMIT-1", "OOO-FILE-1"]));
    expect(models.find((m) => m.id === "echo")?.entitled).toBe(true);
    expect(models.find((m) => m.id === "orwd")?.entitled).toBe(false);
    expect(models.find((m) => m.id === "inum")?.entitled).toBe(false);
    expect(models.find((m) => m.id === "trace")?.entitled).toBe(false);
    expect(pickDefaultHostModelId(models)).toBe("echo");
  });

  it("echo_orwd is default when both entitled", () => {
    const models = buildHostModelsForUser(
      ent(["OOO-COMMIT-1", "OOO-PTR-1", "OOO-ORWD-PATTERN-1"]),
    );
    expect(pickDefaultHostModelId(models)).toBe("echo_orwd");
    const active = resolveActiveHostModel(models, "orwd");
    expect(active.capabilities.echo_capture).toBe(false);
    expect(active.capabilities.orwd_suggest).toBe(true);
  });

  it("falls back when preferred host model is locked", () => {
    const models = buildHostModelsForUser(ent(["OOO-COMMIT-1", "OOO-FILE-1"]));
    expect(models.find((m) => m.id === "mist")?.entitled).toBe(false);
    const active = resolveActiveHostModel(models, "mist");
    expect(active.entitled).toBe(true);
    expect(active.id).toBe("echo");
  });
});

describe("host model preference keys", () => {
  it("exports stable cookie/header/pref key names", async () => {
    const {
      OOO_HOST_MODEL_COOKIE,
      OOO_HOST_MODEL_HEADER,
      OOO_HOST_MODEL_PREF_KEY,
      hostModelIdFromRequest,
    } = await import("@/lib/ooo/host-model-pref");
    expect(OOO_HOST_MODEL_COOKIE).toBe("esi_ooo_host_model_id");
    expect(OOO_HOST_MODEL_HEADER).toBe("x-ooo-host-model");
    expect(OOO_HOST_MODEL_PREF_KEY).toBe("ooo_host_model_id");
    const req = new Request("https://example.test/api/ooo/session", {
      headers: { "x-ooo-host-model": "echo_orwd" },
    });
    expect(hostModelIdFromRequest(req)).toBe("echo_orwd");
    const q = new Request("https://example.test/api/ooo/host-model?host_model=orwd");
    expect(hostModelIdFromRequest(q)).toBe("orwd");
  });
});
