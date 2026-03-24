import { OOO_MODULE_IDS, type OOOModuleId } from "@/lib/ooo/module-ids";

/** Bump when the JSON shape changes (clients may pin on this). */
export const OOO_ENGINE_MANIFEST_SCHEMA_VERSION = 1;

/**
 * Canonical machine-readable list of OOO engine module IDs.
 * Source of truth in code: `lib/ooo/module-ids.ts`. Served at `GET /api/ooo/engine-manifest`.
 */
export function buildOOOEngineManifest(): {
  schema_version: number;
  source_file: string;
  module_ids: OOOModuleId[];
} {
  return {
    schema_version: OOO_ENGINE_MANIFEST_SCHEMA_VERSION,
    source_file: "lib/ooo/module-ids.ts",
    module_ids: [...OOO_MODULE_IDS],
  };
}
