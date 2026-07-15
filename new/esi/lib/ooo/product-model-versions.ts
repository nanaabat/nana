/**
 * Product model versions (what the switcher shows) vs OOO engine protocol.
 *
 * - OOO_PROTOCOL_VERSION / Core: engine wire + geometry (host-agnostic).
 * - Product model version: marketed intelligence surface (Echo 1.5, ORWD 0.1, …).
 *   Bump major.minor when that product’s behavior or training lane ships a better model.
 *
 * Bundle pins stay `OOO-ECHO-rN` for deploy identity; display uses these marketing versions.
 *
 * @see host-models.ts
 * @see ooo/docs/ooo-host-models.md
 */

import type { OooProductSku } from "@/lib/ooo/product-capabilities";
import { OOO_ECHO_BUNDLE_REVISION } from "@/lib/ooo/echo-model";
import { OOO_ORWD_BUNDLE_REVISION } from "@/lib/ooo/forward-model";

/** Keep in sync with `OOO_PROTOCOL_VERSION` in session.ts (avoid circular import). */
const OOO_PROTOCOL_VERSION_PIN = "1.0.0-mvp";

export type OooProductModelVersion = {
  sku: OooProductSku;
  /** Marketing name shown in the switcher, e.g. Echo */
  name: string;
  /** Monotonic major - bump on breaking product capability. */
  major: number;
  /** Monotonic minor - bump when a better model ships inside the same major. */
  minor: number;
  /** Short capability tag (right column in the switcher). */
  tag: string;
};

/**
 * Source of truth for switcher labels. When Echo gets a better model, bump Echo minor
 * (or major). Combo rows recompute from these pins automatically.
 */
export const PRODUCT_MODEL_VERSIONS: Record<OooProductSku, OooProductModelVersion> = {
  echo: {
    sku: "echo",
    name: "Echo",
    major: 1,
    minor: 5,
    tag: "Memory",
  },
  orwd: {
    sku: "orwd",
    name: "ORWD",
    major: 0,
    minor: 1,
    tag: "Forward",
  },
  mist: {
    sku: "mist",
    name: "Mist",
    major: 0,
    minor: 1,
    tag: "Collab",
  },
  inum: {
    sku: "inum",
    name: "Inum",
    major: 0,
    minor: 1,
    tag: "MultiCAD",
  },
  trace: {
    sku: "trace",
    name: "Trace",
    major: 0,
    minor: 1,
    tag: "Overlay",
  },
};

/** Stable product order for combo ids and labels. */
export const PRODUCT_SKU_ORDER: OooProductSku[] = [
  "echo",
  "orwd",
  "mist",
  "inum",
  "trace",
];

export function formatProductModelVersion(v: OooProductModelVersion): string {
  return `${v.name} ${v.major}.${v.minor}`;
}

/** e.g. Echo 1.5 · Memory */
export function formatProductModelLine(sku: OooProductSku): string {
  const v = PRODUCT_MODEL_VERSIONS[sku];
  return `${formatProductModelVersion(v)}  ${v.tag}`;
}

export function sortProducts(products: readonly OooProductSku[]): OooProductSku[] {
  return PRODUCT_SKU_ORDER.filter((p) => products.includes(p));
}

/** Stable host model id: echo | echo_orwd | echo_mist_orwd | … */
export function hostModelIdFromProducts(products: readonly OooProductSku[]): string {
  const sorted = sortProducts(products);
  if (sorted.length === 0) return "echo";
  if (sorted.length === PRODUCT_SKU_ORDER.length) return "all";
  return sorted.join("_");
}

export function productsFromHostModelId(id: string): OooProductSku[] {
  if (id === "all") return [...PRODUCT_SKU_ORDER];
  if (id === "echo_orwd") return ["echo", "orwd"]; // legacy alias still used
  const parts = id.split("_").filter(Boolean) as OooProductSku[];
  return sortProducts(parts.filter((p) => PRODUCT_SKU_ORDER.includes(p)));
}

export type ComboSizeTag = "Solo" | "Pair" | "Trio" | "Quartet" | "All";

export function comboSizeTag(n: number): ComboSizeTag {
  if (n >= PRODUCT_SKU_ORDER.length) return "All";
  if (n === 4) return "Quartet";
  if (n === 3) return "Trio";
  if (n === 2) return "Pair";
  return "Solo";
}

/** Display title like "Echo 1.5" or "Echo 1.5 + ORWD 0.1". */
export function formatHostModelTitle(products: readonly OooProductSku[]): string {
  const sorted = sortProducts(products);
  if (sorted.length === 0) return "Echo 1.5";
  if (sorted.length === PRODUCT_SKU_ORDER.length) {
    return `All ${PRODUCT_MODEL_VERSIONS.echo.major}.${PRODUCT_MODEL_VERSIONS.echo.minor}`;
  }
  return sorted.map((p) => formatProductModelVersion(PRODUCT_MODEL_VERSIONS[p])).join(" + ");
}

/** Right-column tag: Memory / Forward / Pair / … */
export function formatHostModelTag(products: readonly OooProductSku[]): string {
  const sorted = sortProducts(products);
  const size = comboSizeTag(sorted.length);
  if (size === "Solo" && sorted[0]) return PRODUCT_MODEL_VERSIONS[sorted[0]].tag;
  if (size === "All") return "Capped";
  return size;
}

export type OooVersionBundle = {
  /** Engine wire / protocol (OOO Core + session). */
  ooo_protocol: string;
  /** Named bundle pins for deploy identity. */
  bundles: {
    echo: string;
    orwd: string;
  };
  /** Marketing product model versions (switcher). */
  product_models: Record<
    OooProductSku,
    { name: string; version: string; tag: string; major: number; minor: number }
  >;
};

export function buildOooVersionBundle(): OooVersionBundle {
  return {
    ooo_protocol: OOO_PROTOCOL_VERSION_PIN,
    bundles: {
      echo: `OOO-ECHO-r${OOO_ECHO_BUNDLE_REVISION}`,
      orwd: `OOO-ORWD-r${OOO_ORWD_BUNDLE_REVISION}`,
    },
    product_models: {
      echo: {
        name: "Echo",
        version: `${PRODUCT_MODEL_VERSIONS.echo.major}.${PRODUCT_MODEL_VERSIONS.echo.minor}`,
        tag: PRODUCT_MODEL_VERSIONS.echo.tag,
        major: PRODUCT_MODEL_VERSIONS.echo.major,
        minor: PRODUCT_MODEL_VERSIONS.echo.minor,
      },
      orwd: {
        name: "ORWD",
        version: `${PRODUCT_MODEL_VERSIONS.orwd.major}.${PRODUCT_MODEL_VERSIONS.orwd.minor}`,
        tag: PRODUCT_MODEL_VERSIONS.orwd.tag,
        major: PRODUCT_MODEL_VERSIONS.orwd.major,
        minor: PRODUCT_MODEL_VERSIONS.orwd.minor,
      },
      mist: {
        name: "Mist",
        version: `${PRODUCT_MODEL_VERSIONS.mist.major}.${PRODUCT_MODEL_VERSIONS.mist.minor}`,
        tag: PRODUCT_MODEL_VERSIONS.mist.tag,
        major: PRODUCT_MODEL_VERSIONS.mist.major,
        minor: PRODUCT_MODEL_VERSIONS.mist.minor,
      },
      inum: {
        name: "Inum",
        version: `${PRODUCT_MODEL_VERSIONS.inum.major}.${PRODUCT_MODEL_VERSIONS.inum.minor}`,
        tag: PRODUCT_MODEL_VERSIONS.inum.tag,
        major: PRODUCT_MODEL_VERSIONS.inum.major,
        minor: PRODUCT_MODEL_VERSIONS.inum.minor,
      },
      trace: {
        name: "Trace",
        version: `${PRODUCT_MODEL_VERSIONS.trace.major}.${PRODUCT_MODEL_VERSIONS.trace.minor}`,
        tag: PRODUCT_MODEL_VERSIONS.trace.tag,
        major: PRODUCT_MODEL_VERSIONS.trace.major,
        minor: PRODUCT_MODEL_VERSIONS.trace.minor,
      },
    },
  };
}

/** All non-empty subsets in Solo → Pair → Trio → Quartet → All order. */
export function enumerateProductCombos(): OooProductSku[][] {
  return enumerateProductCombosBitmask();
}

function enumerateProductCombosBitmask(): OooProductSku[][] {
  const skus = PRODUCT_SKU_ORDER;
  const singles: OooProductSku[][] = [];
  const pairs: OooProductSku[][] = [];
  const trios: OooProductSku[][] = [];
  const quartets: OooProductSku[][] = [];
  const all: OooProductSku[][] = [];
  const n = skus.length;
  for (let mask = 1; mask < 1 << n; mask++) {
    const combo: OooProductSku[] = [];
    for (let i = 0; i < n; i++) {
      if (mask & (1 << i)) combo.push(skus[i]!);
    }
    if (combo.length === 1) singles.push(combo);
    else if (combo.length === 2) pairs.push(combo);
    else if (combo.length === 3) trios.push(combo);
    else if (combo.length === 4) quartets.push(combo);
    else all.push(combo);
  }
  return [...singles, ...pairs, ...trios, ...quartets, ...all];
}
