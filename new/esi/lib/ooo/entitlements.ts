import { env } from "@/config/env";
import { fetchUserOOOModulesOverride } from "@/lib/db/user-ooo-entitlements";
import {
  DEFAULT_ENABLED_OOO_MODULES,
  OOO_MODULE_IDS,
  type OOOModuleId,
} from "@/lib/ooo/module-ids";

export type OOOEntitlementsPayload = {
  modules: OOOModuleId[];
  bundle_hint: string | null;
  /** How `modules` was derived (for support). */
  source: "env" | "default" | "env+account" | "default+account";
};

function normalizeModuleToken(raw: string): string {
  return String(raw).trim().toUpperCase();
}

function parseEnabledModulesFromEnv(raw: string | undefined): OOOModuleId[] | null {
  if (raw == null || raw.trim() === "") return null;
  const allowed = new Set<string>(OOO_MODULE_IDS as unknown as string[]);
  const out: OOOModuleId[] = [];
  const seen = new Set<string>();
  for (const part of raw.split(/[\s,]+/)) {
    const id = normalizeModuleToken(part);
    if (!id) continue;
    if (!allowed.has(id)) continue;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(id as OOOModuleId);
  }
  return out.length ? out : null;
}

/** Deployment ceiling: env list or all known modules (when env unset). */
export function getDeploymentCeilingModules(): {
  modules: OOOModuleId[];
  ceiling_source: "env" | "default";
} {
  const fromEnv = parseEnabledModulesFromEnv(env.ESI_OOO_ENABLED_MODULES);
  if (fromEnv) {
    return { modules: fromEnv, ceiling_source: "env" };
  }
  return { modules: [...DEFAULT_ENABLED_OOO_MODULES], ceiling_source: "default" };
}

/**
 * Apply per-account DB list if present. Intersection with ceiling (cannot exceed deploy).
 * - account `null`: no row → effective = ceiling
 * - account `[]`: row with empty array → effective = [] (rare; explicit lockout)
 */
export function applyAccountOverrideToCeiling(
  ceiling: OOOModuleId[],
  account: OOOModuleId[] | null
): OOOModuleId[] {
  if (account === null) return [...ceiling];
  const c = new Set(ceiling);
  const order = new Map(OOO_MODULE_IDS.map((id, i) => [id, i]));
  return account
    .filter((m) => c.has(m))
    .sort((a, b) => (order.get(a) ?? 99) - (order.get(b) ?? 99));
}

/**
 * Effective modules for an authenticated user (API + SSR).
 * Use `userId: null` for unauthenticated contexts — returns deployment ceiling only.
 */
export async function getEffectiveOOOEntitlements(
  userId: string | null
): Promise<OOOEntitlementsPayload> {
  const { modules: ceiling, ceiling_source } = getDeploymentCeilingModules();
  const bundle_hint = env.ESI_OOO_BUNDLE_HINT?.trim() || null;

  if (!userId) {
    return {
      modules: ceiling,
      bundle_hint,
      source: ceiling_source === "env" ? "env" : "default",
    };
  }

  let account: OOOModuleId[] | null;
  try {
    account = await fetchUserOOOModulesOverride(userId);
  } catch {
    account = null;
  }

  const modules = applyAccountOverrideToCeiling(ceiling, account);
  const source: OOOEntitlementsPayload["source"] =
    account === null
      ? ceiling_source === "env"
        ? "env"
        : "default"
      : ceiling_source === "env"
        ? "env+account"
        : "default+account";

  return { modules, bundle_hint, source };
}

/** @deprecated Use getEffectiveOOOEntitlements — synchronous path is ceiling-only (no DB). */
export function getOOOEntitlements(): OOOEntitlementsPayload {
  const { modules, ceiling_source } = getDeploymentCeilingModules();
  return {
    modules,
    bundle_hint: env.ESI_OOO_BUNDLE_HINT?.trim() || null,
    source: ceiling_source === "env" ? "env" : "default",
  };
}

export function isModuleEnabled(ent: OOOEntitlementsPayload, moduleId: OOOModuleId): boolean {
  return ent.modules.includes(moduleId);
}
