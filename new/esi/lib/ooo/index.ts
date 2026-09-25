/**
 * OOO — memory infrastructure for 2D/3D CAD. Powers Esi product features.
 *
 * @see lib/ooo/README.md
 */

export {
  OOO_ENGINE,
  ESI_PRODUCT,
  ESI_FEATURES_ON_OOO,
  buildOOOPositioningPayload,
  type EsiFeatureOnOoo,
} from "@/lib/ooo/positioning";

export {
  OOO_VOCABULARY,
  OOO_LAYER_NAMES,
  OOO_CORE_TERMS,
  buildOOOVocabularyPayload,
  type OooVocabularyRow,
  type OooCoreTerm,
  /** @deprecated */
  OOO_GIT_VOCABULARY,
  /** @deprecated */
  OOO_PRODUCT_VOCABULARY,
  /** @deprecated */
  OOO_SURFACE_VOCABULARY,
} from "@/lib/ooo/vocabulary";

export {
  OOO_BUNDLE_TIER_CODENAMES,
  OOO_BUNDLE_TIER_LABELS,
  OOO_BUNDLE_TIER_LEGACY_ALIASES,
  normalizeBundleTierCodename,
  type OooBundleTierCodename,
} from "@/lib/ooo/bundle-tiers";

export { OOO_MODULE_IDS, DEFAULT_ENABLED_OOO_MODULES, type OOOModuleId } from "@/lib/ooo/module-ids";
export { buildOOOEngineManifest, OOO_ENGINE_MANIFEST_SCHEMA_VERSION } from "@/lib/ooo/engine-manifest";
export { buildOooSessionPayload, resolveOooCoreEndpoint, OOO_PROTOCOL_VERSION } from "@/lib/ooo/session";
export type { OooSessionPayload } from "@/lib/ooo/session";
export {
  buildEngineProfilesForUser,
  findEngineProfile,
  getRegisteredNamedBundles,
  type OooEngineProfile,
} from "@/lib/ooo/engine-profiles";
export { getOOOEntitlements, getEffectiveOOOEntitlements, isModuleEnabled } from "@/lib/ooo/entitlements";
export {
  resolveEntitledProducts,
  capabilitiesFromProducts,
  type OooCapabilities,
  type OooProductSku,
} from "@/lib/ooo/product-capabilities";
export {
  buildHostModelsForUser,
  pickDefaultHostModelId,
  resolveActiveHostModel,
  DEFAULT_ALL_MODEL_USAGE_LIMIT,
  type OooHostModel,
  type OooHostModelId,
  type OooModelUsageLimit,
} from "@/lib/ooo/host-models";
export {
  PRODUCT_MODEL_VERSIONS,
  buildOooVersionBundle,
  formatHostModelTitle,
  hostModelIdFromProducts,
  enumerateProductCombos,
} from "@/lib/ooo/product-model-versions";
export {
  requireHostCapability,
  resolveRequestActiveHostModel,
  type HostCapabilityKey,
} from "@/lib/ooo/require-host-capability";
export {
  buildTraceSessionInfo,
  type TraceSessionInfo,
} from "@/lib/ooo/trace-session";
export {
  buildHeyDoodSessionInfo,
  heyDoodBuddyForDownload,
  heyDoodTeacherAllowed,
  type HeyDoodSessionInfo,
} from "@/lib/ooo/hey-dood-session";
export {
  OOO_HOST_MODEL_COOKIE,
  OOO_HOST_MODEL_HEADER,
  OOO_HOST_MODEL_PREF_KEY,
  hostModelIdFromRequest,
  hostModelIdFromCookie,
  hostModelCookieOptions,
  hostModelIdFromUserPreferences,
  saveHostModelIdToUserPreferences,
  resolvePreferredHostModelId,
} from "@/lib/ooo/host-model-pref";
export {
  subscribeAccountHostModelPreference,
  type HostModelPrefChange,
} from "@/lib/ooo/host-model-realtime";
