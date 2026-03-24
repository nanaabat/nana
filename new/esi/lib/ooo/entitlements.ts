import { env } from "@/config/env";
import {
  DEFAULT_ENABLED_OOO_MODULES,
  OOO_MODULE_IDS,
  type OOOModuleId,
} from "@/lib/ooo/module-ids";

export type OOOEntitlementsPayload = {
  /** Enabled module majors for this deployment / tenant (from server config). */
  modules: OOOModuleId[];
  /** Optional marketing bundle label (e.g. echo). Not a substitute for `modules`. */
  bundle_hint: string | null;
  /** Source of the module list (for support debugging). */
  source: "env" | "default";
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

/**
 * Entitlements for API responses (headless integrators + Esi UI).
 * Today: entire `NEXT_PUBLIC_*` deployment uses `ESI_OOO_ENABLED_MODULES` if set; else all modules enabled.
 * Later: per-org row in DB + user metadata override.
 */
export function getOOOEntitlements(): OOOEntitlementsPayload {
  const fromEnv = parseEnabledModulesFromEnv(env.ESI_OOO_ENABLED_MODULES);
  if (fromEnv) {
    return {
      modules: fromEnv,
      bundle_hint: env.ESI_OOO_BUNDLE_HINT?.trim() || null,
      source: "env",
    };
  }
  return {
    modules: DEFAULT_ENABLED_OOO_MODULES,
    bundle_hint: env.ESI_OOO_BUNDLE_HINT?.trim() || null,
    source: "default",
  };
}

export function isModuleEnabled(ent: OOOEntitlementsPayload, moduleId: OOOModuleId): boolean {
  return ent.modules.includes(moduleId);
}
