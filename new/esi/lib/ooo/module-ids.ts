/**
 * OOO engine module majors — memory infrastructure primitives that power Esi features.
 * @see lib/ooo/positioning.ts (ESI_FEATURES_ON_OOO)
 * @see docs/ooo-module-registry.md
 */

export const OOO_MODULE_IDS = [
  "OOO-COMMIT-1",
  "OOO-MAP-1",
  "OOO-FILE-1",
  "OOO-SIDECAR-1",
  "OOO-PTR-1",
  "OOO-EXPORT-1",
  "OOO-MERGE-1",
  /** ORWD pattern / suggest lane (commercial split from Echo). */
  "OOO-ORWD-PATTERN-1",
  /** Trace paper overlay stack (ADR-017). */
  "OOO-TRACE-1",
] as const;

export type OOOModuleId = (typeof OOO_MODULE_IDS)[number];

export const DEFAULT_ENABLED_OOO_MODULES: OOOModuleId[] = [...OOO_MODULE_IDS];
