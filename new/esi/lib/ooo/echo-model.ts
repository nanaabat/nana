/**
 * OOO **Echo** named bundle: pins independent module majors + monotonic bundle revision.
 * Module majors (MAP-v2 vs PTR-v1) do not have to match; bundle revision bumps whenever *any* pin changes.
 *
 * @see docs/ooo-bundle-revisioning.md
 * @see docs/ooo-echo-model-versioning.md (Echo-specific table; rules in bundle-revisioning)
 */

import { formatOOOBundleRevisionId } from "@/lib/ooo/bundle-format";

/** Stable product code for this named bundle (not the revision). */
export const OOO_ECHO_BUNDLE_CODE = "OOO-ECHO" as const;

/**
 * Monotonic revision for **OOO-ECHO** only. Bump by +1 on every deploy that changes any Echo pin
 * (module major, required set, or optional MERGE inclusion in the published manifest).
 * Same release may change 1, 2, or all pillars — still **one** revision step.
 */
export const OOO_ECHO_BUNDLE_REVISION = 1;

/** Canonical bundle instance id (use in API + `.ooo/config.json`). */
export const OOO_ECHO_BUNDLE_ID = formatOOOBundleRevisionId(
  OOO_ECHO_BUNDLE_CODE,
  OOO_ECHO_BUNDLE_REVISION
);

/** @deprecated Prefer `OOO_ECHO_BUNDLE_ID` (`OOO-ECHO-rN`). Kept for changelog search. */
export const OOO_ECHO_LEGACY_ALIAS_V = "OOO-ECHO-v1" as const;

export type OOOEchoBundleCode = typeof OOO_ECHO_BUNDLE_CODE;

/** Short-name component tags (human + docs); majors need not match each other. */
export const OOO_ECHO_COMPONENT_TAGS = {
  fs: "FS-v1",
  commit: "COMMIT-v1",
  map: "MAP-v1",
  ptr: "PTR-v1",
  merge: "MERGE-v1",
} as const;

export type OOOEchoComponentKey = keyof typeof OOO_ECHO_COMPONENT_TAGS;

/** Maps Echo pillars → licensable module IDs (majors are independent per pillar). */
export const OOO_ECHO_MODULE_BY_COMPONENT: Record<OOOEchoComponentKey, string> = {
  fs: "OOO-FILE-1",
  commit: "OOO-COMMIT-1",
  map: "OOO-MAP-1",
  ptr: "OOO-PTR-1",
  merge: "OOO-MERGE-1",
};

export const OOO_ECHO_REQUIRED_COMPONENTS: Exclude<OOOEchoComponentKey, "merge">[] = [
  "fs",
  "commit",
  "map",
  "ptr",
];

export const OOO_ECHO_MERGE_OPTIONAL = true;

export const OOO_ECHO_FORMULA =
  "FS-v1 + COMMIT-v1 + MAP-v1 + PTR-v1 (+ MERGE-v1 optional)";

export function buildOOOEchoBundleManifest(): {
  bundle_code: typeof OOO_ECHO_BUNDLE_CODE;
  bundle_revision: number;
  /** Canonical id, e.g. OOO-ECHO-r1 */
  id: string;
  /** Same revision historically written as OOO-ECHO-v1 */
  deprecated_aliases: string[];
  formula: string;
  components: typeof OOO_ECHO_COMPONENT_TAGS;
  module_by_component: typeof OOO_ECHO_MODULE_BY_COMPONENT;
  required_components: readonly Exclude<OOOEchoComponentKey, "merge">[];
  merge_optional: boolean;
} {
  return {
    bundle_code: OOO_ECHO_BUNDLE_CODE,
    bundle_revision: OOO_ECHO_BUNDLE_REVISION,
    id: OOO_ECHO_BUNDLE_ID,
    deprecated_aliases: [OOO_ECHO_LEGACY_ALIAS_V],
    formula: OOO_ECHO_FORMULA,
    components: { ...OOO_ECHO_COMPONENT_TAGS },
    module_by_component: { ...OOO_ECHO_MODULE_BY_COMPONENT },
    required_components: [...OOO_ECHO_REQUIRED_COMPONENTS],
    merge_optional: OOO_ECHO_MERGE_OPTIONAL,
  };
}

/** @deprecated Use buildOOOEchoBundleManifest */
export const buildOOOEchoModelV1Payload = buildOOOEchoBundleManifest;

/** @deprecated Use OOO_ECHO_BUNDLE_ID */
export const OOO_ECHO_MODEL_ID = OOO_ECHO_BUNDLE_ID;

/** @deprecated Use OOO_ECHO_COMPONENT_TAGS */
export const OOO_ECHO_V1_COMPONENTS = OOO_ECHO_COMPONENT_TAGS;

/** @deprecated Use OOO_ECHO_MODULE_BY_COMPONENT */
export const OOO_ECHO_V1_MODULE_BY_COMPONENT = OOO_ECHO_MODULE_BY_COMPONENT;

/** @deprecated Use OOO_ECHO_REQUIRED_COMPONENTS */
export const OOO_ECHO_V1_REQUIRED_COMPONENTS = OOO_ECHO_REQUIRED_COMPONENTS;

/** @deprecated Use OOO_ECHO_MERGE_OPTIONAL */
export const OOO_ECHO_V1_MERGE_OPTIONAL = OOO_ECHO_MERGE_OPTIONAL;

/** @deprecated Use OOO_ECHO_FORMULA */
export const OOO_ECHO_V1_FORMULA = OOO_ECHO_FORMULA;
