import { buildOOOEchoBundleManifest } from "@/lib/ooo/echo-model";
import { buildOOOMomentBundleManifest } from "@/lib/ooo/moment-model";
import { OOO_MODULE_IDS, type OOOModuleId } from "@/lib/ooo/module-ids";
import { buildOOOPositioningPayload } from "@/lib/ooo/positioning";
import type { OOOPulsePillar } from "@/lib/ooo/pulse-codename";
import {
  buildOOOReleasePulsePayload,
  OOO_RELEASE_BUMPED_PILLARS,
} from "@/lib/ooo/release-pulse";
import { buildOOOVocabularyPayload } from "@/lib/ooo/vocabulary";

/** Bump when the JSON shape changes (clients may pin on this). */
export const OOO_ENGINE_MANIFEST_SCHEMA_VERSION = 3;

type OOONamedBundleManifest =
  | ReturnType<typeof buildOOOEchoBundleManifest>
  | ReturnType<typeof buildOOOMomentBundleManifest>;

/**
 * Canonical machine-readable list of OOO engine module IDs + named bundle pins.
 * Source of truth in code: `lib/ooo/module-ids.ts`, `lib/ooo/echo-model.ts`.
 * Served at `GET /api/ooo/engine-manifest`.
 */
export function buildOOOEngineManifest(): {
  schema_version: number;
  source_file: string;
  positioning: ReturnType<typeof buildOOOPositioningPayload>;
  vocabulary: ReturnType<typeof buildOOOVocabularyPayload>;
  module_ids: OOOModuleId[];
  /** Named bundles (Echo, Moment, …); each has monotonic `bundle_revision` per `bundle_code`. */
  named_bundles: OOONamedBundleManifest[];
  /** @deprecated Use `named_bundles`; same payload for backward compatibility. */
  echo_models: ReturnType<typeof buildOOOEchoBundleManifest>[];
  /** Designer pulse for this deploy; from `lib/ooo/release-pulse.ts`. */
  release_pulse: ReturnType<typeof buildOOOReleasePulsePayload>;
  bumped_pillars: readonly OOOPulsePillar[];
} {
  const echo = buildOOOEchoBundleManifest();
  const moment = buildOOOMomentBundleManifest();
  const releasePulse = buildOOOReleasePulsePayload();
  return {
    schema_version: OOO_ENGINE_MANIFEST_SCHEMA_VERSION,
    source_file: "lib/ooo/",
    positioning: buildOOOPositioningPayload(),
    vocabulary: buildOOOVocabularyPayload(),
    module_ids: [...OOO_MODULE_IDS],
    named_bundles: [echo, moment],
    echo_models: [echo],
    release_pulse: releasePulse,
    bumped_pillars: [...OOO_RELEASE_BUMPED_PILLARS],
  };
}
