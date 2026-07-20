/**
 * Host model presets — every Solo / Pair / Trio / Quartet / All combo of
 * Echo, ORWD, Mist, Inum, Trace.
 *
 * User picks one entitled model; plugin enables that capability mask.
 * The **all** model (and 3+/5 product combos) carry usage caps.
 *
 * Display versions come from product-model-versions.ts (Echo 1.5, …), separate from
 * OOO_PROTOCOL_VERSION / OOO-ECHO-rN deploy pins.
 *
 * @see product-capabilities.ts
 * @see product-model-versions.ts
 * @see ooo/docs/ooo-host-models.md
 */

import type { OOOEntitlementsPayload } from "@/lib/ooo/entitlements";
import {
  EMPTY_OOO_CAPABILITIES,
  capabilitiesFromProducts,
  intersectCapabilities,
  resolveEntitledProducts,
  type OooCapabilities,
  type OooProductSku,
} from "@/lib/ooo/product-capabilities";
import {
  buildOooVersionBundle,
  comboSizeTag,
  enumerateProductCombos,
  formatHostModelTag,
  formatHostModelTitle,
  hostModelIdFromProducts,
  type ComboSizeTag,
  type OooVersionBundle,
} from "@/lib/ooo/product-model-versions";

/** Host model id: echo | orwd | echo_orwd | echo_mist_orwd | all | … */
export type OooHostModelId = string;

export type OooModelUsageLimit = {
  monthly_suggest_calls: number | null;
  monthly_land_count: number | null;
  monthly_explore_creates: number | null;
  max_concurrent_products: number | null;
  note: string;
};

export type OooHostModel = {
  id: OooHostModelId;
  /** Marketing title: "Echo 1.5" or "Echo 1.5 + ORWD 0.1". */
  label: string;
  /** Switcher right column: Memory | Pair | Trio | Capped. */
  tag: string;
  /** Solo | Pair | Trio | All */
  size: ComboSizeTag;
  description: string;
  products: OooProductSku[];
  capabilities: OooCapabilities;
  entitled: boolean;
  usage_limit: OooModelUsageLimit | null;
  /** Free-text search for the switcher. */
  search_text: string;
};

export const DEFAULT_ALL_MODEL_USAGE_LIMIT: OooModelUsageLimit = {
  monthly_suggest_calls: 500,
  monthly_land_count: 2000,
  monthly_explore_creates: 100,
  max_concurrent_products: null,
  note: "All / multi-model usage caps - raise or remove on higher plans.",
};

/** Caps when 3+ products are active (Trio and All). */
export const DEFAULT_COMBO_USAGE_LIMIT: OooModelUsageLimit = {
  monthly_suggest_calls: 800,
  monthly_land_count: 3000,
  monthly_explore_creates: 150,
  max_concurrent_products: null,
  note: "Combo usage caps apply when three or more models are active.",
};

function hasAllProducts(
  entitled: readonly OooProductSku[],
  needed: readonly OooProductSku[],
): boolean {
  const set = new Set(entitled);
  return needed.every((p) => set.has(p));
}

function descriptionFor(products: OooProductSku[], size: ComboSizeTag): string {
  if (size === "All") {
    return "Echo + ORWD + Mist + Inum + Trace. Usage limits apply.";
  }
  if (size === "Solo") {
    const map: Record<OooProductSku, string> = {
      echo: "Past to present: capture, chronicle, Land.",
      orwd: "Present to future: brief, suggest, explore.",
      mist: "Collaboration / vault sharing on shared Core.",
      inum: "Multi-CAD spine: ToolRef and cross-host chronicle.",
      trace: "Trace paper pad: flip pages, dim below, carry forward.",
    };
    return map[products[0]!] ?? "OOO product model.";
  }
  return `${formatHostModelTitle(products)} - activates ${products.length} product slices.`;
}

/**
 * Build selectable host models for this session (31 combos when fully entitled).
 * Optional `effectiveProducts` = entitled ∩ local; combos outside that set are not entitled.
 */
export function buildHostModelsForUser(
  ent: OOOEntitlementsPayload,
  opts?: {
    includeUnentitled?: boolean;
    /** When set, replaces resolveEntitledProducts for entitle checks (local ∩ entitled). */
    effectiveProducts?: readonly OooProductSku[];
    /** Override All / Trio usage caps from the subscriber's plan. */
    usageLimitForAll?: OooModelUsageLimit | null;
    usageLimitForCombo?: OooModelUsageLimit | null;
  },
): OooHostModel[] {
  const entitledProducts = opts?.effectiveProducts
    ? [...opts.effectiveProducts]
    : resolveEntitledProducts(ent);
  const entitledCaps = capabilitiesFromProducts(entitledProducts);
  const includeUnentitled = opts?.includeUnentitled ?? true;
  const versions = buildOooVersionBundle();
  const allLimit = opts?.usageLimitForAll ?? DEFAULT_ALL_MODEL_USAGE_LIMIT;
  const comboLimit = opts?.usageLimitForCombo ?? DEFAULT_COMBO_USAGE_LIMIT;

  const models: OooHostModel[] = [];
  for (const products of enumerateProductCombos()) {
    const id = hostModelIdFromProducts(products);
    const size = comboSizeTag(products.length);
    const entitled = hasAllProducts(entitledProducts, products);
    if (!entitled && !includeUnentitled) continue;

    const requested = capabilitiesFromProducts(products);
    const capabilities = entitled
      ? intersectCapabilities(requested, entitledCaps)
      : { ...EMPTY_OOO_CAPABILITIES };

    const label = formatHostModelTitle(products);
    const tag = formatHostModelTag(products);
    const usage_limit =
      entitled && size === "All"
        ? { ...allLimit }
        : entitled && (size === "Trio" || size === "Quartet")
          ? { ...comboLimit }
          : null;

    models.push({
      id,
      label,
      tag,
      size,
      description: descriptionFor(products, size),
      products: [...products],
      capabilities,
      entitled,
      usage_limit,
      search_text: [id, label, tag, size, products.join(" "), versions.ooo_protocol]
        .join(" ")
        .toLowerCase(),
    });
  }

  return models;
}

export function pickDefaultHostModelId(models: OooHostModel[]): OooHostModelId {
  const entitled = models.filter((m) => m.entitled);
  const prefer =
    entitled.find((m) => m.id === "echo_orwd") ??
    entitled.find((m) => m.id === "all") ??
    entitled.find((m) => m.id === "echo") ??
    entitled[0];
  return prefer?.id ?? "echo";
}

export function findHostModel(
  models: OooHostModel[],
  id: string | null | undefined,
): OooHostModel | undefined {
  if (!id) return undefined;
  return models.find((m) => m.id === id);
}

export function resolveActiveHostModel(
  models: OooHostModel[],
  selectedId: string | null | undefined,
): OooHostModel {
  const selected = findHostModel(models, selectedId);
  if (selected?.entitled) return selected;
  const fallbackId = pickDefaultHostModelId(models);
  return (
    findHostModel(models, fallbackId) ?? {
      id: "echo",
      label: "Echo 1.5",
      tag: "Memory",
      size: "Solo",
      description: "Fallback",
      products: ["echo"],
      capabilities: EMPTY_OOO_CAPABILITIES,
      entitled: false,
      usage_limit: null,
      search_text: "echo",
    }
  );
}

export type OooHostModelsPayload = {
  host_models: OooHostModel[];
  default_host_model_id: OooHostModelId;
  versions: OooVersionBundle;
};

export function buildHostModelsPayload(ent: OOOEntitlementsPayload): OooHostModelsPayload {
  const host_models = buildHostModelsForUser(ent);
  return {
    host_models,
    default_host_model_id: pickDefaultHostModelId(host_models),
    versions: buildOooVersionBundle(),
  };
}
