/**
 * Build authenticated OOO session payload entitlements + engine endpoint + profiles.
 * Loaded after Esi sign-in (web + desktop).
 */

import { env } from "@/config/env";
import { isDoudDeployment, oooCoreUrlForSite } from "@/lib/config/doud-domain-env";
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
import {
  buildHostModelsForUser,
  pickDefaultHostModelId,
  resolveActiveHostModel,
  type OooHostModel,
  type OooHostModelId,
} from "@/lib/ooo/host-models";
import {
  resolveEntitledProducts,
  type OooCapabilities,
  type OooProductSku,
} from "@/lib/ooo/product-capabilities";
import { intersectProductSkus } from "@/lib/ooo/local-products";
import {
  buildOooVersionBundle,
  type OooVersionBundle,
} from "@/lib/ooo/product-model-versions";
import { mintOooCoreTokenV2 } from "@/lib/ooo/core-token";
import {
  buildMistSessionInfo,
  listMistVaultGrantsForUser,
  type MistSessionInfo,
} from "@/lib/ooo/mist-grants";
import {
  buildTraceSessionInfo,
  type TraceSessionInfo,
} from "@/lib/ooo/trace-session";
import {
  buildHeyDoodSessionInfo,
  heyDoodTeacherAllowed,
  type HeyDoodSessionInfo,
} from "@/lib/ooo/hey-dood-session";
import { campusTermsCoverUser } from "@/lib/db/doud-campus-cover";
import { getDoudUxConsent } from "@/lib/db/doud-ux-consent";
import {
  isSubscriptionRowActive,
  resolveOooAccess,
  shouldRequirePaidSubscription,
  subscriptionSummaryFromRow,
  type AccessBlockReason,
} from "@/lib/billing/require-subscription";
import { isFeatureEnabled } from "@/lib/features/flags";
import { resolvePlanForUser } from "@/lib/billing/resolve-plan";
import { isEmailAdmin } from "@/lib/auth/require-admin";
import { fetchUserSubscription, fetchUserSubscriptionAdmin } from "@/lib/db/subscriptions";
import { listVaultLinksForUser } from "@/lib/db/ooo-vault-links";
import type { SubscriptionSummary } from "@/types/billing";
import { defaultOooEndpointForApp } from "@/lib/ooo/vault-bind";
import { filterDoodSkusForHost } from "@/lib/ooo/dood-host-skus";
import {
  actorHandleFromIdentity,
  linkedVaultWriteLaneFields,
} from "@/lib/ooo/doud-collab-branch";

export const OOO_PROTOCOL_VERSION = "1.0.0-mvp";

export type OooSessionPayload = {
  /** True when user has minimum modules and active paid beta subscription (when required). */
  ready: boolean;
  /** Auth user id for this session (GoTrue ticket and/or device lease). */
  user_id?: string;
  protocol: string;
  /** Product ship label (Esi platform). */
  mvp1_ship: typeof OOO_MVP1_SHIP;
  /** Where connectors and sidecar Core should talk (local dev or hosted). */
  ooo_endpoint: string;
  /** Short-lived bearer token for the hosted Core (only when ready + secret configured). */
  core_token?: string;
  ooo_entitlements: OOOEntitlementsPayload;
  /** Paid beta subscription mirror (null when unauthenticated or table missing). */
  subscription: SubscriptionSummary | null;
  /** Set when `ready` is false due to billing or missing hosted Core URL. */
  block_reason?: AccessBlockReason | "hosted_core_missing";
  /** Selectable engine profiles (bundle pins + behavior variants). */
  engine_profiles: OooEngineProfile[];
  default_engine_profile_id: string;
  /** Product SKUs this account may use (echo | orwd | mist | inum | trace). */
  entitled_products: OooProductSku[];
  /**
   * Products available after entitled ∩ local (CAD sends x-ooo-local-products).
   * Dood sends every SKU it can host (or `dood`). Web omits the header.
   */
  effective_products: OooProductSku[];
  /** Local products from CAD header (null when not sent). */
  local_products?: OooProductSku[] | null;
  /** Capability claims for the *active* host model. */
  capabilities: OooCapabilities;
  /**
   * Host plugin model presets (Echo / ORWD / Mist / Trace / combos / All).
   * All-model carries usage_limit for commercial caps.
   */
  host_models: OooHostModel[];
  default_host_model_id: OooHostModelId;
  /** Currently selected product host model (preference or default). */
  active_host_model_id: OooHostModelId;
  /** OOO protocol + product model marketing versions (Echo 1.5, …). */
  versions: OooVersionBundle;
  /** Vault anchor hint for Rhino / desktop. */
  vault_anchor_schema: {
    protocol: string;
    engine_profile_id: string;
    host_model_id: OooHostModelId;
    ooo_endpoint: string;
  };
  /** Local only: Supabase not configured session works without login. */
  dev_preview?: boolean;
  /** Display handle for CAD actor labels (no @). */
  actor_handle?: string;
  /** OOO vault ids linked to this user's Esi projects (owned + collaborating). */
  linked_vaults?: Array<{
    vault_id: string;
    esi_project_id: string;
    esi_project_url: string;
    title?: string;
    membership_role?: string;
    working_branch?: string;
    timeline_id?: string;
  }>;
  /** Mist Phase 1+ entitlements and vault grants mirrored into Core v2 token. */
  mist?: MistSessionInfo;
  /** Trace ADR-017: underlay overlay gate. */
  trace?: TraceSessionInfo;
  /** Hey Dood teacher. False while the hey_dood ring is off. */
  hey_dood?: HeyDoodSessionInfo;
};

/** True when this deployment is esi-test, esi-main, or any non-localhost public URL. */
export function isHostedEsiDeployment(): boolean {
  const app = env.NEXT_PUBLIC_APP_URL.trim().toLowerCase();
  if (!app) return false;
  if (app.includes("localhost") || app.includes("127.0.0.1")) return false;
  return true;
}

export function resolveOooCoreEndpoint(): string {
  if (isDoudDeployment()) return oooCoreUrlForSite("main");
  const raw =
    env.ESI_OOO_CORE_URL?.trim() || env.NEXT_PUBLIC_ESI_OOO_CORE_URL?.trim() || "";
  const hosted = raw.replace(/\/+$/, "");
  const isLoopback = /^(https?:\/\/)?(127\.0\.0\.1|localhost)(:|\/|$)/i.test(hosted);
  if (hosted && !isLoopback) return hosted;
  if (isHostedEsiDeployment()) {
    // Prefer tier default over empty/stale loopback left on Vercel.
    return defaultOooEndpointForApp().replace(/\/+$/, "");
  }
  return hosted || "http://127.0.0.1:8080";
}

export async function buildOooSessionPayload(
  userId: string | null,
  email?: string | null,
  preferredHostModelId?: string | null,
  opts?: { localProducts?: OooProductSku[] | null },
): Promise<OooSessionPayload> {
  const entitlements = await getEffectiveOOOEntitlements(userId);
  const manifest = buildOOOEngineManifest();
  const engine_profiles = buildEngineProfilesForUser(entitlements, manifest.named_bundles);
  const default_engine_profile_id =
    engine_profiles.find((p) => p.is_default)?.id ?? engine_profiles[0]?.id ?? "OOO-ECHO-r1";
  const {
    doodInstallerProducts,
    planHasAllModels,
    scaleUsageLimitForPlan,
  } = await import("@/lib/billing/plan-model-access");
  const { DEFAULT_ALL_MODEL_USAGE_LIMIT, DEFAULT_COMBO_USAGE_LIMIT } = await import(
    "@/lib/ooo/host-models"
  );
  const { hasTempEngineerOooGrant } = await import("@/lib/billing/grant-temp-engineer-ooo");
  const isTempEngineerOoo = Boolean(email) && (await hasTempEngineerOooGrant(email));
  const planRaw = userId
    ? await resolvePlanForUser(userId, email ?? null)
    : ("free" as const);
  // Temp engineers with Legal OOO grant get Pro Beta model set even before seat row exists.
  const plan = isTempEngineerOoo && planRaw === "free" ? ("beta" as const) : planRaw;
  const subRow = userId
    ? (await fetchUserSubscriptionAdmin(userId)) ?? (await fetchUserSubscription(userId))
    : null;
  const entitled_products = filterDoodSkusForHost(
    doodInstallerProducts(
      plan,
      subRow?.product ?? (isTempEngineerOoo ? "temp_engineer" : null),
      resolveEntitledProducts(entitlements),
    ),
    env.NEXT_PUBLIC_APP_URL,
  );
  const local_products = opts?.localProducts ?? null;
  const effective_products = intersectProductSkus(entitled_products, local_products);
  const host_models = buildHostModelsForUser(entitlements, {
    effectiveProducts: effective_products,
    usageLimitForAll: scaleUsageLimitForPlan(plan, DEFAULT_ALL_MODEL_USAGE_LIMIT, subRow?.product),
    usageLimitForCombo: scaleUsageLimitForPlan(plan, DEFAULT_COMBO_USAGE_LIMIT, subRow?.product),
  });
  const default_host_model_id = pickDefaultHostModelId(host_models);
  const active_host = resolveActiveHostModel(
    host_models,
    preferredHostModelId ?? default_host_model_id,
  );
  const active_host_model_id = active_host.id;
  const capabilities = active_host.capabilities;
  const ooo_endpoint = resolveOooCoreEndpoint();

  const subscription = subscriptionSummaryFromRow(subRow);
  const requireSubscription = shouldRequirePaidSubscription();
  const hasCommitModule = isModuleEnabled(entitlements, "OOO-COMMIT-1");
  const isStaff = Boolean(email) && (await isEmailAdmin(email));
  const access = resolveOooAccess({
    requireSubscription,
    subscription,
    hasCommitModule,
    isStaff,
    isTempEngineerOoo,
  });

  const hostedCoreMissing = isHostedEsiDeployment() && !ooo_endpoint;
  // Website plan label can be Pro Beta while Connect still saw "not ready"
  // (cookie subscription miss, or commit module pin off). An active model seat connects.
  const modelSeatReady =
    isSubscriptionRowActive(subRow) &&
    (plan === "beta" || plan === "plus" || plan === "pro_plus" || plan === "staff");
  const ready = (access.ready || modelSeatReady) && !hostedCoreMissing;
  const block_reason = hostedCoreMissing
    ? ("hosted_core_missing" as const)
    : ready
      ? undefined
      : access.block_reason;

  const vaultGrants = userId ? await listMistVaultGrantsForUser(userId) : [];
  const core_token =
    ready && userId ? mintOooCoreTokenV2(userId, vaultGrants) : null;
  const linked_vaults = userId ? await listVaultLinksForUser(userId) : [];
  const paidModelPlan =
    plan === "beta" ||
    plan === "pro_plus" ||
    plan === "plus" ||
    plan === "pro" ||
    plan === "staff" ||
    isStaff;
  const mistLiveRing =
    userId || email
      ? await isFeatureEnabled("mist_live", { userId, email })
      : { allowed: false, reason: "anonymous", flag: null };
  // Unknown flag (migration not applied) still allows paid plans so Core mist routes can be dogfooded.
  const mistLiveOk =
    mistLiveRing.allowed ||
    (mistLiveRing.reason === "unknown_flag" && paidModelPlan);
  const mist = buildMistSessionInfo(plan, vaultGrants, {
    liveEnabled: mistLiveOk && paidModelPlan && planHasAllModels(plan),
  });
  const traceRing =
    userId || email
      ? await isFeatureEnabled("trace_overlay", { userId, email })
      : { allowed: false, reason: "anonymous", flag: null };
  const traceRingOk =
    traceRing.allowed ||
    (traceRing.reason === "unknown_flag" &&
      (plan === "beta" || plan === "pro" || plan === "staff" || isStaff));
  const trace = buildTraceSessionInfo({
    capability: capabilities.trace_overlay,
    ringAllowed: traceRingOk,
  });
  const heyRing =
    userId || email
      ? await isFeatureEnabled("hey_dood", { userId, email })
      : { allowed: false as const };
  const campusCover =
    userId != null && userId !== ""
      ? await campusTermsCoverUser({ id: userId, email })
      : false;
  const uxOptedIn =
    campusCover || (userId ? (await getDoudUxConsent(userId))?.opted_in === true : false);
  const hey_dood = buildHeyDoodSessionInfo(
    heyDoodTeacherAllowed({
      ringAllowed: heyRing.allowed,
      plan,
      isStaff,
    }),
    uxOptedIn,
  );

  return {
    ready,
    ...(userId ? { user_id: userId } : {}),
    ...(userId
      ? {
          actor_handle: actorHandleFromIdentity({
            email,
            userId,
          }),
        }
      : {}),
    ...(core_token ? { core_token } : {}),
    ...(linked_vaults.length > 0
      ? {
          linked_vaults: linked_vaults.map((v) => {
            const lane = linkedVaultWriteLaneFields({
              membershipRole: v.membership_role,
              userId,
              email,
            });
            return {
              vault_id: v.vault_id,
              esi_project_id: v.esi_project_id,
              esi_project_url: v.esi_project_url,
              ...(v.title ? { title: v.title } : {}),
              ...(v.membership_role ? { membership_role: v.membership_role } : {}),
              working_branch: lane.working_branch,
              timeline_id: lane.timeline_id,
            };
          }),
        }
      : {}),
    mist,
    trace,
    hey_dood,
    protocol: OOO_PROTOCOL_VERSION,
    mvp1_ship: OOO_MVP1_SHIP,
    ooo_endpoint,
    ooo_entitlements: entitlements,
    subscription,
    ...(block_reason ? { block_reason } : {}),
    engine_profiles,
    default_engine_profile_id,
    entitled_products,
    effective_products,
    ...(local_products ? { local_products } : {}),
    capabilities,
    host_models,
    default_host_model_id,
    active_host_model_id,
    versions: buildOooVersionBundle(),
    vault_anchor_schema: {
      protocol: OOO_PROTOCOL_VERSION,
      engine_profile_id: default_engine_profile_id,
      host_model_id: active_host_model_id,
      ooo_endpoint,
    },
  };
}
