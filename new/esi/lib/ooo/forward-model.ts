/**
 * OOO **ORWD** named bundle — present→future travel + pattern-informed design completion.
 * Paired with **Echo** (`OOO-ECHO-rN`); **bundled with Echo** at beta.
 *
 * @see ooo/docs/forward-mvp-sub-stages.md
 * @see docs/ooo-orwd-model-versioning.md
 */

import { formatOOOBundleRevisionId } from "@/lib/ooo/bundle-format";

/** Stable product code for this named bundle (not the revision). */
export const OOO_ORWD_BUNDLE_CODE = "OOO-ORWD" as const;

/** Monotonic revision for **OOO-ORWD** only. */
export const OOO_ORWD_BUNDLE_REVISION = 0;

/** Canonical bundle instance id (use in API + `~/.esi/orwd-setup.json`). */
export const OOO_ORWD_BUNDLE_ID = formatOOOBundleRevisionId(
  OOO_ORWD_BUNDLE_CODE,
  OOO_ORWD_BUNDLE_REVISION,
);

/** @deprecated Prefer `OOO_ORWD_BUNDLE_ID`. */
export const OOO_FORWARD_BUNDLE_ID = OOO_ORWD_BUNDLE_ID;

export type OOOOrwdBundleCode = typeof OOO_ORWD_BUNDLE_CODE;

export const OOO_ORWD_FORMULA = "branch timelines + pattern-index (+ Echo memory optional)";

/** @deprecated Prefer `OOO_ORWD_FORMULA`. */
export const OOO_FORWARD_FORMULA = OOO_ORWD_FORMULA;

export const OOO_ORWD_COMPONENT_TAGS = {
  commit: "COMMIT-v1",
  ptr: "PTR-v1",
  patternIndex: "pattern-index",
} as const;

export const OOO_ORWD_MODULE_BY_COMPONENT = {
  commit: "OOO-COMMIT-1",
  ptr: "OOO-PTR-1",
} as const;

export function buildOOOOrwdBundleManifest(): {
  bundle_code: typeof OOO_ORWD_BUNDLE_CODE;
  bundle_revision: number;
  id: string;
  label: "ORWD";
  formula: string;
  requires_echo: false;
  recommends_echo: true;
  bundled_with_echo: false;
  components: typeof OOO_ORWD_COMPONENT_TAGS;
  module_by_component: typeof OOO_ORWD_MODULE_BY_COMPONENT;
} {
  return {
    bundle_code: OOO_ORWD_BUNDLE_CODE,
    bundle_revision: OOO_ORWD_BUNDLE_REVISION,
    id: OOO_ORWD_BUNDLE_ID,
    label: "ORWD",
    formula: OOO_ORWD_FORMULA,
    requires_echo: false,
    recommends_echo: true,
    bundled_with_echo: false,
    components: { ...OOO_ORWD_COMPONENT_TAGS },
    module_by_component: { ...OOO_ORWD_MODULE_BY_COMPONENT },
  };
}

/** @deprecated Prefer buildOOOOrwdBundleManifest */
export const buildOOOForwardBundleManifest = buildOOOOrwdBundleManifest;
