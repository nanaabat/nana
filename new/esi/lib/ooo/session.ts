/**
 * Build authenticated OOO session payload — entitlements + engine endpoint + profiles.
 * Loaded after Esi sign-in (web + desktop).
 */

import { env } from "@/config/env";
import { OOO_MVP1_SHIP } from "@/lib/ooo/mvp1-ship";
import { buildOOOEngineManifest } from "@/lib/ooo/engine-manifest";
import {
  buildEngineProfilesForUser,
  type OooEngineProfile,
} from "@/lib/ooo/engine-profiles";
import {
  getEffectiveOOOEntitlements,
  isModuleEnabled,
  type OOOEntitlementsPayload,
} from "@/lib/ooo/entitlements";

export const OOO_PROTOCOL_VERSION = "1.0.0-mvp";

export type OooSessionPayload = {
  /** True when user has minimum modules to use OOO memory (COMMIT). */
  ready: boolean;
  protocol: string;
  /** Product ship label (Esi platform). */
  mvp1_ship: typeof OOO_MVP1_SHIP;
  /** Where connectors and sidecar Core should talk (local dev or hosted). */
  ooo_endpoint: string;
  ooo_entitlements: OOOEntitlementsPayload;
  /** Selectable engine profiles (bundle pins + behavior variants). */
  engine_profiles: OooEngineProfile[];
  default_engine_profile_id: string;
  /** Vault anchor hint for Rhino / desktop. */
  vault_anchor_schema: {
    protocol: string;
    engine_profile_id: string;
    ooo_endpoint: string;
  };
  /** Local only: Supabase not configured — session works without login. */
  dev_preview?: boolean;
};

export function resolveOooCoreEndpoint(): string {
  const url =
    env.ESI_OOO_CORE_URL?.trim() ||
    env.NEXT_PUBLIC_ESI_OOO_CORE_URL?.trim() ||
    "http://127.0.0.1:8080";
  return url.replace(/\/+$/, "");
}

export async function buildOooSessionPayload(userId: string | null): Promise<OooSessionPayload> {
  const entitlements = await getEffectiveOOOEntitlements(userId);
  const manifest = buildOOOEngineManifest();
  const engine_profiles = buildEngineProfilesForUser(entitlements, manifest.named_bundles);
  const default_engine_profile_id =
    engine_profiles.find((p) => p.is_default)?.id ?? engine_profiles[0]?.id ?? "OOO-ECHO-r1";
  const ooo_endpoint = resolveOooCoreEndpoint();
  const ready = isModuleEnabled(entitlements, "OOO-COMMIT-1");

  return {
    ready,
    protocol: OOO_PROTOCOL_VERSION,
    mvp1_ship: OOO_MVP1_SHIP,
    ooo_endpoint,
    ooo_entitlements: entitlements,
    engine_profiles,
    default_engine_profile_id,
    vault_anchor_schema: {
      protocol: OOO_PROTOCOL_VERSION,
      engine_profile_id: default_engine_profile_id,
      ooo_endpoint,
    },
  };
}
