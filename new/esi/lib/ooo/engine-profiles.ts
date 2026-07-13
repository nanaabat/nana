/**
 * Selectable OOO engine profiles — named bundles + behavior variants (ADR-011).
 */

import { buildOOOEchoBundleManifest } from "@/lib/ooo/echo-model";
import { buildOOOMomentBundleManifest } from "@/lib/ooo/moment-model";
import {
  OOO_MVP1_BUNDLE_ID,
  OOO_MVP1_SHIP,
  OOO_MVP1_SHIP_ONLY,
} from "@/lib/ooo/mvp1-ship";
import {
  isModuleEnabled,
  type OOOEntitlementsPayload,
} from "@/lib/ooo/entitlements";
import type { OOOModuleId } from "@/lib/ooo/module-ids";

export type OooEngineProfile = {
  id: string;
  label: string;
  description: string;
  bundle_code: string;
  bundle_revision: number;
  formula: string;
  module_pins: OOOModuleId[];
  /** When set, Merge room uses this module major explicitly. */
  merge_module?: OOOModuleId;
  is_default: boolean;
};

type NamedBundle =
  | ReturnType<typeof buildOOOEchoBundleManifest>
  | ReturnType<typeof buildOOOMomentBundleManifest>;

function modulesFromBundle(bundle: NamedBundle): OOOModuleId[] {
  const pins = Object.values(bundle.module_by_component) as OOOModuleId[];
  if (bundle.merge_optional) {
    return pins.filter((m) => m !== "OOO-MERGE-1");
  }
  return pins;
}

function userHasBundleModules(ent: OOOEntitlementsPayload, modules: OOOModuleId[]): boolean {
  return modules.every((m) => isModuleEnabled(ent, m));
}

function profileFromBundle(
  bundle: NamedBundle,
  opts?: { is_default?: boolean; label?: string; description?: string }
): OooEngineProfile {
  const isMvp1 = bundle.id === OOO_MVP1_BUNDLE_ID;
  return {
    id: bundle.id,
    label: opts?.label ?? (isMvp1 ? OOO_MVP1_SHIP.label : bundle.bundle_code.replace(/^OOO-/, "")),
    description:
      opts?.description ??
      (isMvp1 ? `${OOO_MVP1_SHIP.tagline} — ${OOO_MVP1_SHIP.scope}` : bundle.formula),
    bundle_code: bundle.bundle_code,
    bundle_revision: bundle.bundle_revision,
    formula: bundle.formula,
    module_pins: modulesFromBundle(bundle),
    is_default: opts?.is_default ?? false,
  };
}

/** All bundles registered for this deploy (extend when adding Echo, Moment, Trace SKUs). */
export function getRegisteredNamedBundles(): NamedBundle[] {
  return [buildOOOEchoBundleManifest(), buildOOOMomentBundleManifest()];
}

/**
 * Profiles the signed-in user may select on the Chronicle.
 * Includes behavior variants (e.g. classic merge on the same Echo stack).
 */
export function buildEngineProfilesForUser(
  ent: OOOEntitlementsPayload,
  _manifestBundles?: NamedBundle[]
): OooEngineProfile[] {
  const bundles = _manifestBundles ?? getRegisteredNamedBundles();
  const profiles: OooEngineProfile[] = [];

  for (const bundle of bundles) {
    if (OOO_MVP1_SHIP_ONLY && bundle.bundle_code === "OOO-MOMENT") continue;

    const pins = modulesFromBundle(bundle);
    if (!userHasBundleModules(ent, pins)) continue;
    profiles.push(
      profileFromBundle(bundle, {
        is_default: bundle.id === OOO_MVP1_BUNDLE_ID,
      })
    );

    if (
      bundle.id === OOO_MVP1_BUNDLE_ID &&
      isModuleEnabled(ent, "OOO-MERGE-1") &&
      bundle.merge_optional
    ) {
      profiles.push({
        ...profileFromBundle(bundle),
        id: `${bundle.id}@merge-classic`,
        label: `${OOO_MVP1_SHIP.label} · Merge room`,
        description: `${OOO_MVP1_SHIP.tagline} — human merge (Merge v1)`,
        merge_module: "OOO-MERGE-1",
        is_default: false,
      });
    }
  }

  if (profiles.length === 0 && isModuleEnabled(ent, "OOO-COMMIT-1")) {
    const echo = buildOOOEchoBundleManifest();
    profiles.push(profileFromBundle(echo, { is_default: true }));
  }

  if (profiles.length > 0 && !profiles.some((p) => p.is_default)) {
    profiles[0] = { ...profiles[0], is_default: true };
  }

  return profiles;
}

export function findEngineProfile(
  profiles: OooEngineProfile[],
  id: string | null | undefined
): OooEngineProfile | undefined {
  if (!id) return undefined;
  return profiles.find((p) => p.id === id);
}
