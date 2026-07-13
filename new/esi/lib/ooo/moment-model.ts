/**
 * **Moment** named bundle — minimal checkpoint tier (see docs/ooo-bundle-matrix.md).
 */

import { formatOOOBundleRevisionId } from "@/lib/ooo/bundle-format";

export const OOO_MOMENT_BUNDLE_CODE = "OOO-MOMENT" as const;
export const OOO_MOMENT_BUNDLE_REVISION = 1;

export const OOO_MOMENT_BUNDLE_ID = formatOOOBundleRevisionId(
  OOO_MOMENT_BUNDLE_CODE,
  OOO_MOMENT_BUNDLE_REVISION
);

export const OOO_MOMENT_FORMULA = "COMMIT-v1 (+ PTR-v1 partial)";

export function buildOOOMomentBundleManifest() {
  return {
    bundle_code: OOO_MOMENT_BUNDLE_CODE,
    bundle_revision: OOO_MOMENT_BUNDLE_REVISION,
    id: OOO_MOMENT_BUNDLE_ID,
    deprecated_aliases: [] as string[],
    formula: OOO_MOMENT_FORMULA,
    components: {
      commit: "COMMIT-v1",
      ptr: "PTR-v1",
    },
    module_by_component: {
      commit: "OOO-COMMIT-1",
      ptr: "OOO-PTR-1",
    },
    required_components: ["commit"] as const,
    merge_optional: false,
  };
}
