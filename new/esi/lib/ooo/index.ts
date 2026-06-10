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

export { OOO_MODULE_IDS, DEFAULT_ENABLED_OOO_MODULES, type OOOModuleId } from "@/lib/ooo/module-ids";
export { buildOOOEngineManifest, OOO_ENGINE_MANIFEST_SCHEMA_VERSION } from "@/lib/ooo/engine-manifest";
export { getOOOEntitlements, getEffectiveOOOEntitlements, isModuleEnabled } from "@/lib/ooo/entitlements";
